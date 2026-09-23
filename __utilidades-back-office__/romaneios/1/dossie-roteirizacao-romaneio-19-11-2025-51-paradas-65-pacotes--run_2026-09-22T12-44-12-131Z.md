# Dossiê Analítico de Roteirização · Relatório Completo para IA

> Este documento contém a síntese matemática, variáveis de cálculo, explicabilidade algorítmica e sequência de paradas geradas pelo **Laboratório de Roteirização Experimental** (`routing-lab`). Foi estruturado especificamente para auditoria e raciocínio por modelos de linguagem (IA) sem necessidade de capturas de tela.

## 1. Metadados do Experimento

- **ID da Rodada**: `run_2026-09-22T12-44-12-131Z`
- **Data e Hora de Geração**: `2026-09-22T12:44:48.291Z`
- **Cenário / Romaneio**: **Romaneio: 19-11-2025 (51 paradas, 65 pacotes)** (ID: `romaneio_1790080942642_19-11-2025`)
- **Arquivo Importado**: `19-11-2025.xlsx`
- **Código(s) AT / Manifesto**: `AT202511198JQJE`
- **Ponto de Partida**: Veículo Independente Posicionado no Mapa 🚗 (`-22.980535, -43.206790`)
- **Modalidade do Circuito**: **Rota Aberta** (o roteiro encerra na última entrega programada)
- **Total de Paradas Físicas**: **51** entregas
- **Total de Pacotes Transportados**: **65** pacotes
- **Tempo Total de Processamento da Rodada**: 16350 ms

## 2. Parâmetros e Variáveis de Cálculo

### 2.1 Fórmula de Avaliação e Pontuação de Rotas
- **Nome**: Distância Veicular Pura (ID: `preset-vehicle-distance`, Revisão: 1)
- **Unidade de Saída**: `meters`
- **Definição**: Score = Constante + ∑ (Peso × Métrica)

| Métrica | Peso Aplicado | Unidade da Métrica | Significado Operacional |
|---|---|---|---|
| `vehicleDistanceMeters` | **1** | m | Distância viária percorrida pelo veículo |

### 2.2 Malha Viária e Topologia Urbana
- **Provedor**: Malha Viária OSM (Malha OSM em cache (4418 nós viários))
- **Fingerprint SHA-256 do Grafo**: `e3b855a36bb4683a12bf070637ea8f30e7cf165ccba00958933a0aa09ab9c324`
- **Política de Roteamento**: Tolerância a descontinuidades urbanas com fallback haversine calibrado (1.35x).

### 2.3 Extremos de Circuito e Ponto de Partida
- **Ponto de Partida**: Veículo Independente Posicionado no Mapa 🚗 (`-22.980535, -43.206790`)
- **Modo do Circuito**: **Rota Aberta** (o roteiro encerra na última entrega programada)

## 3. Resultados Comparativos das Receitas

### Resultados Comparativos da Rodada

- **Fórmula de Avaliação**: Distância Veicular Pura (ID: `preset-vehicle-distance`, Unidade: `meters`)
  - _Descrição_: Minimiza estritamente os metros rodados pelo veículo sobre a malha viária.

| # | Receita | Status | Score Final | Distância Veículo | Distância a Pé | Duração Total | Tempo CPU | Operações |
|---|---|---|---|---|---|---|---|---|
| 1º | **Relocate / Or-opt 1 (com Construtor NN)** | ✅ Concluída | `16054.87 meters` | 16.05 km | 0 m | 38min 32s | 52 ms | 7671 ops (52 passos) |
| 2º | **Inserção Mais Econômica (Cheapest Insertion)** | ✅ Concluída | `16082.44 meters` | 16.08 km | 0 m | 38min 36s | 17 ms | 22151 ops (52 passos) |
| 3º | **Vizinho Mais Próximo (Nearest Neighbor)** | ✅ Concluída | `18373.96 meters` | 18.37 km | 0 m | 44min 6s | 3 ms | 1326 ops (52 passos) |
| 4º | **2-opt Dirigido (com Construtor NN)** | ✅ Concluída | `18373.96 meters` | 18.37 km | 0 m | 44min 6s | 13 ms | 2601 ops (52 passos) |
| 5º | **SPIKE-003 Adaptada para o Lab (v1)** | ✅ Concluída | `18373.96 meters` | 18.37 km | 0 m | 44min 6s | 13 ms | 2601 ops (52 passos) |
| 6º | **Ordem Original de Importação** | ✅ Concluída | `19647.63 meters` | 19.65 km | 0 m | 47min 9s | 3 ms | 1 ops (52 passos) |
| 7º | **Referência SPIKE-003 (Histórica)** | ✅ Concluída | `54398.40 meters` | 54.40 km | 0 m | 2h 11min | 667 ms | 1414843 ops (50 passos) |

#### Decomposição das Variáveis de Cálculo da Fórmula por Receita

- **Relocate / Or-opt 1 (com Construtor NN)** (Score: `16054.87 meters`):
  - `vehicleDistanceMeters`: valor bruto = **16054.873856468013**, peso = **1**, contribuição = **16054.87**
- **Inserção Mais Econômica (Cheapest Insertion)** (Score: `16082.44 meters`):
  - `vehicleDistanceMeters`: valor bruto = **16082.435927753248**, peso = **1**, contribuição = **16082.44**
- **Vizinho Mais Próximo (Nearest Neighbor)** (Score: `18373.96 meters`):
  - `vehicleDistanceMeters`: valor bruto = **18373.956946355524**, peso = **1**, contribuição = **18373.96**
- **2-opt Dirigido (com Construtor NN)** (Score: `18373.96 meters`):
  - `vehicleDistanceMeters`: valor bruto = **18373.956946355524**, peso = **1**, contribuição = **18373.96**
- **SPIKE-003 Adaptada para o Lab (v1)** (Score: `18373.96 meters`):
  - `vehicleDistanceMeters`: valor bruto = **18373.956946355524**, peso = **1**, contribuição = **18373.96**
- **Ordem Original de Importação** (Score: `19647.63 meters`):
  - `vehicleDistanceMeters`: valor bruto = **19647.63271200436**, peso = **1**, contribuição = **19647.63**
- **Referência SPIKE-003 (Histórica)** (Score: `54398.40 meters`):
  - `vehicleDistanceMeters`: valor bruto = **54398.40429074667**, peso = **1**, contribuição = **54398.40**


## 4. Itinerário Detalhado da Receita em Foco: Vizinho Mais Próximo (Nearest Neighbor)

- **Status da Rota**: `completed`
- **Score**: `18373.96 meters`
- **Total de Trechos Viários (Legs)**: 52

### Sequência Completa de Paradas (52 paradas/pontos)

> **Modo**: Rota Aberta com Partida Independente 🚗

| Passo | Tipo | Identificador | Endereço / Notas | Coordenadas | Pacotes | Distância Trecho | Tempo Trecho | Distância Acumulada | Tempo Acumulado |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 🚗 Partida | `start-external` | Ponto de Partida do Veículo | `-22.980535, -43.206790` | - | 0 m | 0 s | 0 m | 0 s |
| 2 | 📦 Entrega | `pt_-22.98078,-43.20625` | Avenida Epitácio Pessoa, 1354, Posto Ipiranga | `-22.980778, -43.206253` | 1 | 341 m | 49 s | 341 m | 49 s |
| 3 | 📦 Entrega | `pt_-22.98100,-43.20559` | Rua Alberto de Campos, 266, Portaria | `-22.980997, -43.205589` | 1 | 375 m | 54 s | 716 m | 1min 43s |
| 4 | 📦 Entrega | `pt_-22.98107,-43.20337` | Rua Alberto de Campos, 168, Portaria | `-22.981068, -43.203373` | 1 | 227 m | 33 s | 943 m | 2min 16s |
| 5 | 📦 Entrega | `pt_-22.98096,-43.20303` | Rua Alberto de Campos, 166, Portaria - ligar para 95 | `-22.980965, -43.203031` | 1 | 34 m | 5 s | 978 m | 2min 21s |
| 6 | 📦 Entrega | `pt_-22.98063,-43.20333` | Rua Almirante Saddock de Sá, 266, Clinica cdpi Ipanema | `-22.980629, -43.203331` | 1 | 199 m | 29 s | 1.18 km | 2min 49s |
| 7 | 📦 Entrega | `pt_-22.98132,-43.20103` | Rua Alberto de Campos, 77, Apt 404 | `-22.981323, -43.201027` | 1 | 479 m | 1min 9s | 1.66 km | 3min 58s |
| 8 | 📦 Entrega | `pt_-22.98127,-43.20035` | Rua Alberto de Campos, 64, Apto 402 | `-22.981273, -43.200348` | 1 | 69 m | 10 s | 1.72 km | 4min 8s |
| 9 | 📦 Entrega | `pt_-22.98112,-43.19951` | Rua Alberto de Campos, 40, Ap. 1002 | `-22.981117, -43.199512` | 1 | 85 m | 12 s | 1.81 km | 4min 20s |
| 10 | 📦 Entrega | `pt_-22.98115,-43.19935` | Rua Alberto de Campos, 10, Bloco B apt 1805 | `-22.981150, -43.199352` | 2 | 17 m | 2 s | 1.83 km | 4min 23s |
| 11 | 📦 Entrega | `pt_-22.98093,-43.19933` | Rua Alberto de Campos, 12, Portaria Ivan | `-22.980934, -43.199326` | 1 | 1 m | 0 s | 1.83 km | 4min 23s |
| 12 | 📦 Entrega | `pt_-22.98126,-43.19928` | Rua Alberto de Campos, 10a, Apto 801 | `-22.981257, -43.199284` | 1 | 6 m | 1 s | 1.83 km | 4min 24s |
| 13 | 📦 Entrega | `pt_-22.98103,-43.19919` | Rua Alberto de Campos, 10b, 10b ap 506 | `-22.981026, -43.199192` | 1 | 7 m | 1 s | 1.84 km | 4min 25s |
| 14 | 📦 Entrega | `pt_-22.98193,-43.19936` | Rua Nascimento Silva, 4, Bl B ap 1201 segundo predio | `-22.981928, -43.199356` | 4 | 81 m | 12 s | 1.92 km | 4min 37s |
| 15 | 📦 Entrega | `pt_-22.98034,-43.20222` | Rua Almirante Saddock de Sá, 133, Apt 202 | `-22.980335, -43.202225` | 1 | 747 m | 1min 48s | 2.67 km | 6min 24s |
| 16 | 📦 Entrega | `pt_-22.97931,-43.20113` | Avenida Epitácio Pessoa, 1924, Em frente a estação do metrô | `-22.979307, -43.201126` | 1 | 284 m | 41 s | 2.95 km | 7min 5s |
| 17 | 📦 Entrega | `pt_-22.97928,-43.20085` | Avenida Epitácio Pessoa, 1952, AP 901 | `-22.979281, -43.200848` | 3 | 28 m | 4 s | 2.98 km | 7min 9s |
| 18 | 📦 Entrega | `pt_-22.97890,-43.19950` | Avenida Epitácio Pessoa, 2080, Apt 901 | `-22.978901, -43.199501` | 1 | 143 m | 21 s | 3.12 km | 7min 30s |
| 19 | 📦 Entrega | `pt_-22.97834,-43.19866` | Avenida Epitácio Pessoa, 2214, Apto 301 | `-22.978342, -43.198662` | 2 | 101 m | 15 s | 3.22 km | 7min 44s |
| 20 | 📦 Entrega | `pt_-22.97750,-43.19710` | Rua Professor Gastão Bahiana, 575, Apartamento101 | `-22.977501, -43.197102` | 1 | 240 m | 35 s | 3.46 km | 8min 19s |
| 21 | 📦 Entrega | `pt_-22.97730,-43.19700` | Rua Professor Gastão Bahiana, 496, 605 | `-22.977301, -43.196999` | 3 | 9 m | 1 s | 3.47 km | 8min 20s |
| 22 | 📦 Entrega | `pt_-22.97511,-43.19847` | Avenida Epitácio Pessoa, 2566, Bl B Apt 101 | `-22.975109, -43.198467` | 2 | 1.55 km | 3min 44s | 5.03 km | 12min 4s |
| 23 | 📦 Entrega | `pt_-22.97452,-43.19929` | Avenida Epitácio Pessoa, 2664, Bl 2 ap 904 | `-22.974516, -43.199295` | 2 | 160 m | 23 s | 5.19 km | 12min 27s |
| 24 | 📦 Entrega | `pt_-22.97355,-43.20157` | Avenida Epitácio Pessoa, 2900, 802 | `-22.973551, -43.201572` | 1 | 273 m | 39 s | 5.46 km | 13min 6s |
| 25 | 📦 Entrega | `pt_-22.97265,-43.20391` | Avenida Epitácio Pessoa, 2780, 608 | `-22.972651, -43.203915` | 3 | 287 m | 41 s | 5.75 km | 13min 48s |
| 26 | 📦 Entrega | `pt_-22.97300,-43.20444` | Avenida Epitácio Pessoa, 2990, Kadu portaria | `-22.972996, -43.204441` | 1 | 66 m | 9 s | 5.81 km | 13min 57s |
| 27 | 📦 Entrega | `pt_-22.97330,-43.20560` | Avenida Epitácio Pessoa, 3330, 1102 | `-22.973301, -43.205601` | 1 | 120 m | 17 s | 5.93 km | 14min 14s |
| 28 | 📦 Entrega | `pt_-22.97420,-43.20680` | Avenida Epitácio Pessoa, 3490, 603 | `-22.974199, -43.206799` | 1 | 156 m | 22 s | 6.09 km | 14min 37s |
| 29 | 📦 Entrega | `pt_-22.97210,-43.20740` | Rua Tabatinguera, 30 | `-22.972099, -43.207401` | 1 | 347 m | 50 s | 6.44 km | 15min 27s |
| 30 | 📦 Entrega | `pt_-22.97150,-43.20710` | Avenida Epitácio Pessoa, 4000, Apto 702 | `-22.971500, -43.207100` | 1 | 73 m | 10 s | 6.51 km | 15min 37s |
| 31 | 📦 Entrega | `pt_-22.97008,-43.20607` | Avenida Epitácio Pessoa, 4180, Portaria | `-22.970076, -43.206074` | 2 | 746 m | 1min 47s | 7.25 km | 17min 25s |
| 32 | 📦 Entrega | `pt_-22.96985,-43.20574` | Avenida Epitácio Pessoa, 4224, Apt  507 | `-22.969852, -43.205742` | 1 | 41 m | 6 s | 7.30 km | 17min 31s |
| 33 | 📦 Entrega | `pt_-22.96942,-43.20512` | Rua Ministro Armando de Alencar, 16, Av Eptacio Pessoa | `-22.969421, -43.205124` | 1 | 91 m | 13 s | 7.39 km | 17min 44s |
| 34 | 📦 Entrega | `pt_-22.96897,-43.20484` | Avenida Epitácio Pessoa, 4376, 402 | `-22.968967, -43.204841` | 1 | 105 m | 15 s | 7.49 km | 17min 59s |
| 35 | 📦 Entrega | `pt_-22.96702,-43.20313` | Rua Fonte da Saudade, 329, Portaria marlene | `-22.967018, -43.203129` | 1 | 298 m | 43 s | 7.79 km | 18min 42s |
| 36 | 📦 Entrega | `pt_-22.96704,-43.20240` | Rua Almeida Godinho, 19, DEIXAR NA PORTARIA | `-22.967037, -43.202400` | 1 | 103 m | 15 s | 7.89 km | 18min 57s |
| 37 | 📦 Entrega | `pt_-22.96545,-43.20256` | Rua Fonte da Saudade, 241, Loja A Padaria Santa marta | `-22.965448, -43.202564` | 1 | 215 m | 31 s | 8.11 km | 19min 28s |
| 38 | 📦 Entrega | `pt_-22.96537,-43.20255` | Rua Fonte da Saudade, 241, Padaria Santa Marta | `-22.965366, -43.202549` | 1 | 9 m | 1 s | 8.12 km | 19min 29s |
| 39 | 📦 Entrega | `pt_-22.96367,-43.20284` | Rua Fonte da Saudade, 165, 201 | `-22.963667, -43.202835` | 1 | 191 m | 28 s | 8.31 km | 19min 57s |
| 40 | 📦 Entrega | `pt_-22.96330,-43.20260` | Rua Fonte da Saudade, 137, Portaria | `-22.963301, -43.202599` | 1 | 38 m | 5 s | 8.35 km | 20min 2s |
| 41 | 📦 Entrega | `pt_-22.96350,-43.20298` | Rua Fonte da Saudade, 156, Apto 201 | `-22.963503, -43.202980` | 1 | 631 m | 1min 31s | 8.98 km | 21min 33s |
| 42 | 📦 Entrega | `pt_-22.96404,-43.20285` | Rua Fonte da Saudade, 170, apartamrnto 1201 | `-22.964041, -43.202854` | 1 | 61 m | 9 s | 9.04 km | 21min 42s |
| 43 | 📦 Entrega | `pt_-22.96422,-43.20280` | Rua Fonte da Saudade, 204, Escola Bem me quer | `-22.964220, -43.202801` | 1 | 20 m | 3 s | 9.06 km | 21min 45s |
| 44 | 📦 Entrega | `pt_-22.96204,-43.20687` | Avenida Av AlexandreFerreira, 115, Ao, 602 | `-22.962042, -43.206867` | 1 | 1.03 km | 2min 28s | 10.09 km | 24min 13s |
| 45 | 📦 Entrega | `pt_-22.96220,-43.20705` | Rua Frei Leandro, 99, 501 | `-22.962200, -43.207050` | 1 | 124 m | 18 s | 10.21 km | 24min 31s |
| 46 | 📦 Entrega | `pt_-22.96280,-43.20733` | Avenida Borges de Medeiros, 3647, Entrada na lateral do prédio | `-22.962795, -43.207333` | 1 | 351 m | 51 s | 10.56 km | 25min 21s |
| 47 | 📦 Entrega | `pt_-22.96279,-43.20736` | Avenida Borges de Medeiros, 3607, Funcionario wanderson | `-22.962789, -43.207363` | 1 | 3 m | 0 s | 10.57 km | 25min 22s |
| 48 | 📦 Entrega | `pt_-22.96276,-43.20737` | Avenida Borges de Medeiros, 3607, Apt 403 | `-22.962759, -43.207375` | 1 | 1 m | 0 s | 10.57 km | 25min 22s |
| 49 | 📦 Entrega | `pt_-22.96749,-43.20281` | Rua Negreiros Lobato, 23, Apt 104 | `-22.967491, -43.202808` | 1 | 1.21 km | 2min 54s | 11.78 km | 28min 16s |
| 50 | 📦 Entrega | `pt_-22.98154,-43.20528` | Rua Barão de Jaguaripe, 97, SOMENTE DIAS UTEIS | `-22.981539, -43.205276` | 1 | 4.99 km | 11min 58s | 16.76 km | 40min 14s |
| 51 | 📦 Entrega | `pt_-22.98151,-43.20370` | Rua Barão de Jaguaripe, 38, Entregar na portaria | `-22.981514, -43.203702` | 1 | 161 m | 23 s | 16.92 km | 40min 37s |
| 52 | 📦 Entrega | `pt_-22.98008,-43.20106` | Rua Almirante Saddock de Sá, 7, Ultimo predio da rua | `-22.980080, -43.201057` | 1 | 427 m | 1min 1s | 17.35 km | 41min 39s |

- **Distância Total Percorrida**: 17.35 km
- **Tempo Total em Deslocamento**: 41min 39s


## 5. Explicabilidade Algorítmica Passo a Passo

### Explicabilidade Algorítmica Passo a Passo (Vizinho Mais Próximo (Nearest Neighbor))

Total de decisões sequenciais registradas: **52 passos**.

#### Passo #1: De `start-external` ➔ Para `del_pt_-22.98078,-43.20625`
- **Justificativa Algorítmica**: Partindo de Ponto de Partida do Veículo. Dentre 50 candidatas não visitadas, escolheu pt_-22.98078,-43.20625 com menor distância viária (341m). A 2ª melhor opção (pt_-22.98100,-43.20559) estava a 420m (+79m / +23%).
- **Progresso Acumulado**: 341 m · 49 s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.98078,-43.20625` | 341 m | 61 m | 5.59x | 49 s | 341.1 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto de partida do veículo |
| 2 | `pt_-22.98100,-43.20559` | 420 m | 133 m | 3.16x | 1 min | 419.8 | +79 m | ❌ Descartado | +79m em relação ao vizinho mais próximo |
| 3 | `pt_-22.98107,-43.20337` | 647 m | 355 m | 1.82x | 1min 33s | 646.7 | +306 m | ❌ Descartado | +306m em relação ao vizinho mais próximo |
| 4 | `pt_-22.98096,-43.20303` | 681 m | 388 m | 1.76x | 1min 38s | 681.0 | +340 m | ❌ Descartado | +340m em relação ao vizinho mais próximo |
| 5 | `pt_-22.98154,-43.20528` | 691 m | 191 m | 3.62x | 1min 40s | 691.5 | +350 m | ❌ Descartado | +350m em relação ao vizinho mais próximo |
| 6 | `pt_-22.98151,-43.20370` | 852 m | 334 m | 2.55x | 2min 3s | 852.4 | +511 m | ❌ Descartado | +511m em relação ao vizinho mais próximo |
| 7 | `pt_-22.98063,-43.20333` | 880 m | 354 m | 2.48x | 2min 7s | 879.6 | +538 m | ❌ Descartado | +538m em relação ao vizinho mais próximo |
| 8 | `pt_-22.97931,-43.20113` | 887 m | 596 m | 1.49x | 2min 8s | 887.2 | +546 m | ❌ Descartado | +546m em relação ao vizinho mais próximo |
| 9 | `pt_-22.98132,-43.20103` | 888 m | 596 m | 1.49x | 2min 8s | 888.1 | +547 m | ❌ Descartado | +547m em relação ao vizinho mais próximo |
| 10 | `pt_-22.97928,-43.20085` | 915 m | 624 m | 1.47x | 2min 12s | 915.4 | +574 m | ❌ Descartado | +574m em relação ao vizinho mais próximo |

#### Passo #2: De `del_pt_-22.98078,-43.20625` ➔ Para `del_pt_-22.98100,-43.20559`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.98078,-43.20625. Dentre 49 candidatas não visitadas, escolheu pt_-22.98100,-43.20559 com menor distância viária (375m). A 2ª melhor opção (pt_-22.98154,-43.20528) estava a 472m (+97m / +26%).
- **Progresso Acumulado**: 716 m · 1min 43s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.98100,-43.20559` | 375 m | 72 m | 5.21x | 54 s | 375.2 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.98154,-43.20528` | 472 m | 131 m | 3.61x | 1min 8s | 472.5 | +97 m | ❌ Descartado | +97m em relação ao vizinho mais próximo |
| 3 | `pt_-22.97931,-43.20113` | 558 m | 550 m | 1.01x | 1min 20s | 557.5 | +182 m | ❌ Descartado | +182m em relação ao vizinho mais próximo |
| 4 | `pt_-22.97928,-43.20085` | 586 m | 578 m | 1.01x | 1min 24s | 585.7 | +210 m | ❌ Descartado | +210m em relação ao vizinho mais próximo |
| 5 | `pt_-22.98107,-43.20337` | 602 m | 297 m | 2.03x | 1min 27s | 602.2 | +227 m | ❌ Descartado | +227m em relação ao vizinho mais próximo |
| 6 | `pt_-22.98151,-43.20370` | 633 m | 274 m | 2.31x | 1min 31s | 633.4 | +258 m | ❌ Descartado | +258m em relação ao vizinho mais próximo |
| 7 | `pt_-22.98096,-43.20303` | 636 m | 331 m | 1.92x | 1min 32s | 636.5 | +261 m | ❌ Descartado | +261m em relação ao vizinho mais próximo |
| 8 | `pt_-22.97890,-43.19950` | 729 m | 722 m | 1.01x | 1min 45s | 728.8 | +354 m | ❌ Descartado | +354m em relação ao vizinho mais próximo |
| 9 | `pt_-22.97834,-43.19866` | 830 m | 823 m | 1.01x | 1min 60s | 830.1 | +455 m | ❌ Descartado | +455m em relação ao vizinho mais próximo |
| 10 | `pt_-22.98063,-43.20333` | 835 m | 300 m | 2.78x | 2 min | 835.0 | +460 m | ❌ Descartado | +460m em relação ao vizinho mais próximo |

#### Passo #3: De `del_pt_-22.98100,-43.20559` ➔ Para `del_pt_-22.98107,-43.20337`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.98100,-43.20559. Dentre 48 candidatas não visitadas, escolheu pt_-22.98107,-43.20337 com menor distância viária (227m). A 2ª melhor opção (pt_-22.98096,-43.20303) estava a 261m (+34m / +15%).
- **Progresso Acumulado**: 943 m · 2min 16s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.98107,-43.20337` | 227 m | 227 m | 1.00x | 33 s | 227.0 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.98096,-43.20303` | 261 m | 262 m | 1.00x | 38 s | 261.3 | +34 m | ❌ Descartado | +34m em relação ao vizinho mais próximo |
| 3 | `pt_-22.98063,-43.20333` | 460 m | 235 m | 1.96x | 1min 6s | 459.8 | +233 m | ❌ Descartado | +233m em relação ao vizinho mais próximo |
| 4 | `pt_-22.98132,-43.20103` | 468 m | 468 m | 1.00x | 1min 7s | 468.4 | +241 m | ❌ Descartado | +241m em relação ao vizinho mais próximo |
| 5 | `pt_-22.98034,-43.20222` | 537 m | 352 m | 1.53x | 1min 17s | 537.3 | +310 m | ❌ Descartado | +310m em relação ao vizinho mais próximo |
| 6 | `pt_-22.98127,-43.20035` | 537 m | 537 m | 1.00x | 1min 17s | 537.4 | +310 m | ❌ Descartado | +310m em relação ao vizinho mais próximo |
| 7 | `pt_-22.97931,-43.20113` | 562 m | 494 m | 1.14x | 1min 21s | 561.8 | +335 m | ❌ Descartado | +335m em relação ao vizinho mais próximo |
| 8 | `pt_-22.98008,-43.20106` | 567 m | 475 m | 1.19x | 1min 22s | 567.0 | +340 m | ❌ Descartado | +340m em relação ao vizinho mais próximo |
| 9 | `pt_-22.97928,-43.20085` | 590 m | 522 m | 1.13x | 1min 25s | 589.9 | +363 m | ❌ Descartado | +363m em relação ao vizinho mais próximo |
| 10 | `pt_-22.98112,-43.19951` | 622 m | 622 m | 1.00x | 1min 30s | 622.0 | +395 m | ❌ Descartado | +395m em relação ao vizinho mais próximo |

#### Passo #4: De `del_pt_-22.98107,-43.20337` ➔ Para `del_pt_-22.98096,-43.20303`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.98107,-43.20337. Dentre 47 candidatas não visitadas, escolheu pt_-22.98096,-43.20303 com menor distância viária (34m). A 2ª melhor opção (pt_-22.98063,-43.20333) estava a 233m (+199m / +579%).
- **Progresso Acumulado**: 978 m · 2min 21s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.98096,-43.20303` | 34 m | 37 m | 0.93x | 5 s | 34.3 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.98063,-43.20333` | 233 m | 49 m | 4.75x | 34 s | 232.9 | +199 m | ❌ Descartado | +199m em relação ao vizinho mais próximo |
| 3 | `pt_-22.98132,-43.20103` | 241 m | 242 m | 1.00x | 35 s | 241.4 | +207 m | ❌ Descartado | +207m em relação ao vizinho mais próximo |
| 4 | `pt_-22.98034,-43.20222` | 310 m | 143 m | 2.17x | 45 s | 310.3 | +276 m | ❌ Descartado | +276m em relação ao vizinho mais próximo |
| 5 | `pt_-22.98127,-43.20035` | 310 m | 310 m | 1.00x | 45 s | 310.4 | +276 m | ❌ Descartado | +276m em relação ao vizinho mais próximo |
| 6 | `pt_-22.98008,-43.20106` | 340 m | 261 m | 1.30x | 49 s | 340.0 | +306 m | ❌ Descartado | +306m em relação ao vizinho mais próximo |
| 7 | `pt_-22.98112,-43.19951` | 395 m | 395 m | 1.00x | 57 s | 395.0 | +361 m | ❌ Descartado | +361m em relação ao vizinho mais próximo |
| 8 | `pt_-22.97931,-43.20113` | 399 m | 302 m | 1.32x | 58 s | 399.4 | +365 m | ❌ Descartado | +365m em relação ao vizinho mais próximo |
| 9 | `pt_-22.98115,-43.19935` | 412 m | 412 m | 1.00x | 59 s | 411.6 | +377 m | ❌ Descartado | +377m em relação ao vizinho mais próximo |
| 10 | `pt_-22.98093,-43.19933` | 413 m | 415 m | 1.00x | 59 s | 413.1 | +379 m | ❌ Descartado | +379m em relação ao vizinho mais próximo |

#### Passo #5: De `del_pt_-22.98096,-43.20303` ➔ Para `del_pt_-22.98063,-43.20333`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.98096,-43.20303. Dentre 46 candidatas não visitadas, escolheu pt_-22.98063,-43.20333 com menor distância viária (199m). A 2ª melhor opção (pt_-22.98132,-43.20103) estava a 207m (+9m / +4%).
- **Progresso Acumulado**: 1.18 km · 2min 49s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.98063,-43.20333` | 199 m | 48 m | 4.14x | 29 s | 198.6 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.98132,-43.20103` | 207 m | 209 m | 0.99x | 30 s | 207.1 | +9 m | ❌ Descartado | +9m em relação ao vizinho mais próximo |
| 3 | `pt_-22.98034,-43.20222` | 276 m | 108 m | 2.56x | 40 s | 276.0 | +77 m | ❌ Descartado | +77m em relação ao vizinho mais próximo |
| 4 | `pt_-22.98127,-43.20035` | 276 m | 277 m | 1.00x | 40 s | 276.1 | +78 m | ❌ Descartado | +78m em relação ao vizinho mais próximo |
| 5 | `pt_-22.98008,-43.20106` | 306 m | 225 m | 1.36x | 44 s | 305.7 | +107 m | ❌ Descartado | +107m em relação ao vizinho mais próximo |
| 6 | `pt_-22.98112,-43.19951` | 361 m | 361 m | 1.00x | 52 s | 360.7 | +162 m | ❌ Descartado | +162m em relação ao vizinho mais próximo |
| 7 | `pt_-22.97931,-43.20113` | 365 m | 268 m | 1.36x | 53 s | 365.1 | +167 m | ❌ Descartado | +167m em relação ao vizinho mais próximo |
| 8 | `pt_-22.98115,-43.19935` | 377 m | 377 m | 1.00x | 54 s | 377.3 | +179 m | ❌ Descartado | +179m em relação ao vizinho mais próximo |
| 9 | `pt_-22.98093,-43.19933` | 379 m | 379 m | 1.00x | 55 s | 378.8 | +180 m | ❌ Descartado | +180m em relação ao vizinho mais próximo |
| 10 | `pt_-22.98126,-43.19928` | 385 m | 385 m | 1.00x | 55 s | 384.9 | +186 m | ❌ Descartado | +186m em relação ao vizinho mais próximo |

#### Passo #6: De `del_pt_-22.98063,-43.20333` ➔ Para `del_pt_-22.98132,-43.20103`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.98063,-43.20333. Dentre 45 candidatas não visitadas, escolheu pt_-22.98132,-43.20103 com menor distância viária (479m). A 2ª melhor opção (pt_-22.98034,-43.20222) estava a 548m (+69m / +14%).
- **Progresso Acumulado**: 1.66 km · 3min 58s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.98132,-43.20103` | 479 m | 248 m | 1.93x | 1min 9s | 479.1 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.98034,-43.20222` | 548 m | 118 m | 4.64x | 1min 19s | 548.0 | +69 m | ❌ Descartado | +69m em relação ao vizinho mais próximo |
| 3 | `pt_-22.98127,-43.20035` | 548 m | 314 m | 1.75x | 1min 19s | 548.1 | +69 m | ❌ Descartado | +69m em relação ao vizinho mais próximo |
| 4 | `pt_-22.98008,-43.20106` | 578 m | 241 m | 2.40x | 1min 23s | 577.7 | +99 m | ❌ Descartado | +99m em relação ao vizinho mais próximo |
| 5 | `pt_-22.97931,-43.20113` | 629 m | 269 m | 2.34x | 1min 31s | 629.4 | +150 m | ❌ Descartado | +150m em relação ao vizinho mais próximo |
| 6 | `pt_-22.98112,-43.19951` | 633 m | 395 m | 1.60x | 1min 31s | 632.7 | +154 m | ❌ Descartado | +154m em relação ao vizinho mais próximo |
| 7 | `pt_-22.98115,-43.19935` | 649 m | 411 m | 1.58x | 1min 33s | 649.2 | +170 m | ❌ Descartado | +170m em relação ao vizinho mais próximo |
| 8 | `pt_-22.98093,-43.19933` | 651 m | 411 m | 1.58x | 1min 34s | 650.7 | +172 m | ❌ Descartado | +172m em relação ao vizinho mais próximo |
| 9 | `pt_-22.98126,-43.19928` | 657 m | 420 m | 1.56x | 1min 35s | 656.9 | +178 m | ❌ Descartado | +178m em relação ao vizinho mais próximo |
| 10 | `pt_-22.97928,-43.20085` | 658 m | 295 m | 2.23x | 1min 35s | 657.5 | +178 m | ❌ Descartado | +178m em relação ao vizinho mais próximo |

#### Passo #7: De `del_pt_-22.98132,-43.20103` ➔ Para `del_pt_-22.98127,-43.20035`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.98132,-43.20103. Dentre 44 candidatas não visitadas, escolheu pt_-22.98127,-43.20035 com menor distância viária (69m). A 2ª melhor opção (pt_-22.98112,-43.19951) estava a 154m (+85m / +123%).
- **Progresso Acumulado**: 1.72 km · 4min 8s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.98127,-43.20035` | 69 m | 70 m | 0.99x | 10 s | 69.0 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.98112,-43.19951` | 154 m | 157 m | 0.98x | 22 s | 153.6 | +85 m | ❌ Descartado | +85m em relação ao vizinho mais próximo |
| 3 | `pt_-22.98115,-43.19935` | 170 m | 173 m | 0.98x | 25 s | 170.2 | +101 m | ❌ Descartado | +101m em relação ao vizinho mais próximo |
| 4 | `pt_-22.98093,-43.19933` | 172 m | 179 m | 0.96x | 25 s | 171.7 | +103 m | ❌ Descartado | +103m em relação ao vizinho mais próximo |
| 5 | `pt_-22.98126,-43.19928` | 178 m | 179 m | 0.99x | 26 s | 177.8 | +109 m | ❌ Descartado | +109m em relação ao vizinho mais próximo |
| 6 | `pt_-22.98103,-43.19919` | 185 m | 191 m | 0.97x | 27 s | 185.0 | +116 m | ❌ Descartado | +116m em relação ao vizinho mais próximo |
| 7 | `pt_-22.98193,-43.19936` | 266 m | 184 m | 1.44x | 38 s | 265.5 | +197 m | ❌ Descartado | +197m em relação ao vizinho mais próximo |
| 8 | `pt_-22.98034,-43.20222` | 737 m | 165 m | 4.47x | 1min 46s | 737.1 | +668 m | ❌ Descartado | +668m em relação ao vizinho mais próximo |
| 9 | `pt_-22.98008,-43.20106` | 767 m | 138 m | 5.56x | 1min 50s | 766.8 | +698 m | ❌ Descartado | +698m em relação ao vizinho mais próximo |
| 10 | `pt_-22.98151,-43.20370` | 772 m | 275 m | 2.81x | 1min 51s | 772.0 | +703 m | ❌ Descartado | +703m em relação ao vizinho mais próximo |

#### Passo #8: De `del_pt_-22.98127,-43.20035` ➔ Para `del_pt_-22.98112,-43.19951`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.98127,-43.20035. Dentre 43 candidatas não visitadas, escolheu pt_-22.98112,-43.19951 com menor distância viária (85m). A 2ª melhor opção (pt_-22.98115,-43.19935) estava a 101m (+17m / +20%).
- **Progresso Acumulado**: 1.81 km · 4min 20s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.98112,-43.19951` | 85 m | 87 m | 0.97x | 12 s | 84.6 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.98115,-43.19935` | 101 m | 103 m | 0.98x | 15 s | 101.2 | +17 m | ❌ Descartado | +17m em relação ao vizinho mais próximo |
| 3 | `pt_-22.98093,-43.19933` | 103 m | 111 m | 0.92x | 15 s | 102.7 | +18 m | ❌ Descartado | +18m em relação ao vizinho mais próximo |
| 4 | `pt_-22.98126,-43.19928` | 109 m | 109 m | 1.00x | 16 s | 108.8 | +24 m | ❌ Descartado | +24m em relação ao vizinho mais próximo |
| 5 | `pt_-22.98103,-43.19919` | 116 m | 122 m | 0.95x | 17 s | 116.0 | +31 m | ❌ Descartado | +31m em relação ao vizinho mais próximo |
| 6 | `pt_-22.98193,-43.19936` | 197 m | 125 m | 1.57x | 28 s | 196.5 | +112 m | ❌ Descartado | +112m em relação ao vizinho mais próximo |
| 7 | `pt_-22.98034,-43.20222` | 701 m | 219 m | 3.20x | 1min 41s | 700.6 | +616 m | ❌ Descartado | +616m em relação ao vizinho mais próximo |
| 8 | `pt_-22.98008,-43.20106` | 730 m | 151 m | 4.84x | 1min 45s | 730.3 | +646 m | ❌ Descartado | +646m em relação ao vizinho mais próximo |
| 9 | `pt_-22.98151,-43.20370` | 736 m | 344 m | 2.14x | 1min 46s | 735.6 | +651 m | ❌ Descartado | +651m em relação ao vizinho mais próximo |
| 10 | `pt_-22.97931,-43.20113` | 790 m | 233 m | 3.39x | 1min 54s | 789.7 | +705 m | ❌ Descartado | +705m em relação ao vizinho mais próximo |

#### Passo #9: De `del_pt_-22.98112,-43.19951` ➔ Para `del_pt_-22.98115,-43.19935`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.98112,-43.19951. Dentre 42 candidatas não visitadas, escolheu pt_-22.98115,-43.19935 com menor distância viária (17m). A 2ª melhor opção (pt_-22.98093,-43.19933) estava a 18m (+1m / +9%).
- **Progresso Acumulado**: 1.83 km · 4min 23s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.98115,-43.19935` | 17 m | 17 m | 0.97x | 2 s | 16.6 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.98093,-43.19933` | 18 m | 28 m | 0.64x | 3 s | 18.0 | +1 m | ❌ Descartado | +1m em relação ao vizinho mais próximo |
| 3 | `pt_-22.98126,-43.19928` | 24 m | 28 m | 0.86x | 3 s | 24.2 | +8 m | ❌ Descartado | +8m em relação ao vizinho mais próximo |
| 4 | `pt_-22.98103,-43.19919` | 31 m | 34 m | 0.92x | 5 s | 31.4 | +15 m | ❌ Descartado | +15m em relação ao vizinho mais próximo |
| 5 | `pt_-22.98193,-43.19936` | 112 m | 92 m | 1.22x | 16 s | 111.9 | +95 m | ❌ Descartado | +95m em relação ao vizinho mais próximo |
| 6 | `pt_-22.98034,-43.20222` | 785 m | 291 m | 2.70x | 1min 53s | 785.2 | +769 m | ❌ Descartado | +769m em relação ao vizinho mais próximo |
| 7 | `pt_-22.98008,-43.20106` | 815 m | 196 m | 4.16x | 1min 57s | 814.9 | +798 m | ❌ Descartado | +798m em relação ao vizinho mais próximo |
| 8 | `pt_-22.98151,-43.20370` | 820 m | 431 m | 1.90x | 1min 58s | 820.2 | +804 m | ❌ Descartado | +804m em relação ao vizinho mais próximo |
| 9 | `pt_-22.97931,-43.20113` | 874 m | 260 m | 3.36x | 2min 6s | 874.3 | +858 m | ❌ Descartado | +858m em relação ao vizinho mais próximo |
| 10 | `pt_-22.97928,-43.20085` | 902 m | 246 m | 3.67x | 2min 10s | 902.5 | +886 m | ❌ Descartado | +886m em relação ao vizinho mais próximo |

#### Passo #10: De `del_pt_-22.98115,-43.19935` ➔ Para `del_pt_-22.98093,-43.19933`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.98115,-43.19935. Dentre 41 candidatas não visitadas, escolheu pt_-22.98093,-43.19933 com menor distância viária (1m). A 2ª melhor opção (pt_-22.98126,-43.19928) estava a 8m (+6m / +414%).
- **Progresso Acumulado**: 1.83 km · 4min 23s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.98093,-43.19933` | 1 m | 24 m | 0.06x | 0 s | 1.5 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.98126,-43.19928` | 8 m | 14 m | 0.54x | 1 s | 7.6 | +6 m | ❌ Descartado | +6m em relação ao vizinho mais próximo |
| 3 | `pt_-22.98103,-43.19919` | 15 m | 21 m | 0.70x | 2 s | 14.8 | +13 m | ❌ Descartado | +13m em relação ao vizinho mais próximo |
| 4 | `pt_-22.98193,-43.19936` | 95 m | 87 m | 1.10x | 14 s | 95.4 | +94 m | ❌ Descartado | +94m em relação ao vizinho mais próximo |
| 5 | `pt_-22.98034,-43.20222` | 802 m | 308 m | 2.60x | 1min 55s | 801.8 | +800 m | ❌ Descartado | +800m em relação ao vizinho mais próximo |
| 6 | `pt_-22.98008,-43.20106` | 831 m | 211 m | 3.94x | 1min 60s | 831.5 | +830 m | ❌ Descartado | +830m em relação ao vizinho mais próximo |
| 7 | `pt_-22.98151,-43.20370` | 837 m | 447 m | 1.87x | 2 min | 836.7 | +835 m | ❌ Descartado | +835m em relação ao vizinho mais próximo |
| 8 | `pt_-22.97931,-43.20113` | 891 m | 274 m | 3.25x | 2min 8s | 890.9 | +889 m | ❌ Descartado | +889m em relação ao vizinho mais próximo |
| 9 | `pt_-22.97928,-43.20085` | 919 m | 258 m | 3.56x | 2min 12s | 919.0 | +918 m | ❌ Descartado | +918m em relação ao vizinho mais próximo |
| 10 | `pt_-22.97890,-43.19950` | 1.06 km | 251 m | 4.23x | 2min 33s | 1062.2 | +1.06 km | ❌ Descartado | +1061m em relação ao vizinho mais próximo |

#### Passo #11: De `del_pt_-22.98093,-43.19933` ➔ Para `del_pt_-22.98126,-43.19928`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.98093,-43.19933. Dentre 40 candidatas não visitadas, escolheu pt_-22.98126,-43.19928 com menor distância viária (6m). A 2ª melhor opção (pt_-22.98103,-43.19919) estava a 13m (+7m / +117%).
- **Progresso Acumulado**: 1.83 km · 4min 24s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.98126,-43.19928` | 6 m | 36 m | 0.17x | 1 s | 6.1 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.98103,-43.19919` | 13 m | 17 m | 0.78x | 2 s | 13.3 | +7 m | ❌ Descartado | +7m em relação ao vizinho mais próximo |
| 3 | `pt_-22.98193,-43.19936` | 94 m | 111 m | 0.85x | 14 s | 93.9 | +88 m | ❌ Descartado | +88m em relação ao vizinho mais próximo |
| 4 | `pt_-22.98034,-43.20222` | 803 m | 304 m | 2.64x | 1min 56s | 803.2 | +797 m | ❌ Descartado | +797m em relação ao vizinho mais próximo |
| 5 | `pt_-22.98008,-43.20106` | 833 m | 201 m | 4.14x | 1min 60s | 832.9 | +827 m | ❌ Descartado | +827m em relação ao vizinho mais próximo |
| 6 | `pt_-22.98151,-43.20370` | 838 m | 453 m | 1.85x | 2min 1s | 838.2 | +832 m | ❌ Descartado | +832m em relação ao vizinho mais próximo |
| 7 | `pt_-22.97931,-43.20113` | 892 m | 258 m | 3.46x | 2min 8s | 892.4 | +886 m | ❌ Descartado | +886m em relação ao vizinho mais próximo |
| 8 | `pt_-22.97928,-43.20085` | 921 m | 241 m | 3.82x | 2min 13s | 920.5 | +914 m | ❌ Descartado | +914m em relação ao vizinho mais próximo |
| 9 | `pt_-22.97890,-43.19950` | 1.06 km | 227 m | 4.69x | 2min 33s | 1063.6 | +1.06 km | ❌ Descartado | +1058m em relação ao vizinho mais próximo |
| 10 | `pt_-22.97834,-43.19866` | 1.16 km | 296 m | 3.94x | 2min 48s | 1165.0 | +1.16 km | ❌ Descartado | +1159m em relação ao vizinho mais próximo |

#### Passo #12: De `del_pt_-22.98126,-43.19928` ➔ Para `del_pt_-22.98103,-43.19919`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.98126,-43.19928. Dentre 39 candidatas não visitadas, escolheu pt_-22.98103,-43.19919 com menor distância viária (7m). A 2ª melhor opção (pt_-22.98193,-43.19936) estava a 88m (+81m / +1121%).
- **Progresso Acumulado**: 1.84 km · 4min 25s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.98103,-43.19919` | 7 m | 27 m | 0.27x | 1 s | 7.2 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.98193,-43.19936` | 88 m | 75 m | 1.17x | 13 s | 87.8 | +81 m | ❌ Descartado | +81m em relação ao vizinho mais próximo |
| 3 | `pt_-22.98034,-43.20222` | 809 m | 318 m | 2.55x | 1min 57s | 809.4 | +802 m | ❌ Descartado | +802m em relação ao vizinho mais próximo |
| 4 | `pt_-22.98008,-43.20106` | 839 m | 224 m | 3.75x | 2min 1s | 839.1 | +832 m | ❌ Descartado | +832m em relação ao vizinho mais próximo |
| 5 | `pt_-22.98151,-43.20370` | 844 m | 453 m | 1.86x | 2min 2s | 844.3 | +837 m | ❌ Descartado | +837m em relação ao vizinho mais próximo |
| 6 | `pt_-22.97931,-43.20113` | 898 m | 287 m | 3.13x | 2min 9s | 898.5 | +891 m | ❌ Descartado | +891m em relação ao vizinho mais próximo |
| 7 | `pt_-22.97928,-43.20085` | 927 m | 272 m | 3.41x | 2min 13s | 926.6 | +919 m | ❌ Descartado | +919m em relação ao vizinho mais próximo |
| 8 | `pt_-22.97890,-43.19950` | 1.07 km | 263 m | 4.07x | 2min 34s | 1069.8 | +1.06 km | ❌ Descartado | +1063m em relação ao vizinho mais próximo |
| 9 | `pt_-22.97834,-43.19866` | 1.17 km | 330 m | 3.55x | 2min 49s | 1171.1 | +1.16 km | ❌ Descartado | +1164m em relação ao vizinho mais próximo |
| 10 | `pt_-22.97750,-43.19710` | 1.39 km | 474 m | 2.93x | 3min 20s | 1386.9 | +1.38 km | ❌ Descartado | +1380m em relação ao vizinho mais próximo |

#### Passo #13: De `del_pt_-22.98103,-43.19919` ➔ Para `del_pt_-22.98193,-43.19936`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.98103,-43.19919. Dentre 38 candidatas não visitadas, escolheu pt_-22.98193,-43.19936 com menor distância viária (81m). A 2ª melhor opção (pt_-22.98034,-43.20222) estava a 817m (+736m / +913%).
- **Progresso Acumulado**: 1.92 km · 4min 37s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.98193,-43.19936` | 81 m | 102 m | 0.79x | 12 s | 80.6 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.98034,-43.20222` | 817 m | 320 m | 2.55x | 1min 58s | 816.6 | +736 m | ❌ Descartado | +736m em relação ao vizinho mais próximo |
| 3 | `pt_-22.98008,-43.20106` | 846 m | 218 m | 3.88x | 2min 2s | 846.3 | +766 m | ❌ Descartado | +766m em relação ao vizinho mais próximo |
| 4 | `pt_-22.98151,-43.20370` | 852 m | 465 m | 1.83x | 2min 3s | 851.5 | +771 m | ❌ Descartado | +771m em relação ao vizinho mais próximo |
| 5 | `pt_-22.97931,-43.20113` | 906 m | 275 m | 3.29x | 2min 10s | 905.7 | +825 m | ❌ Descartado | +825m em relação ao vizinho mais próximo |
| 6 | `pt_-22.97928,-43.20085` | 934 m | 258 m | 3.62x | 2min 14s | 933.8 | +853 m | ❌ Descartado | +853m em relação ao vizinho mais próximo |
| 7 | `pt_-22.97890,-43.19950` | 1.08 km | 238 m | 4.53x | 2min 35s | 1077.0 | +996 m | ❌ Descartado | +996m em relação ao vizinho mais próximo |
| 8 | `pt_-22.97834,-43.19866` | 1.18 km | 303 m | 3.89x | 2min 50s | 1178.3 | +1.10 km | ❌ Descartado | +1098m em relação ao vizinho mais próximo |
| 9 | `pt_-22.97750,-43.19710` | 1.39 km | 447 m | 3.12x | 3min 21s | 1394.1 | +1.31 km | ❌ Descartado | +1314m em relação ao vizinho mais próximo |
| 10 | `pt_-22.97730,-43.19700` | 1.40 km | 471 m | 2.98x | 3min 22s | 1402.9 | +1.32 km | ❌ Descartado | +1322m em relação ao vizinho mais próximo |

#### Passo #14: De `del_pt_-22.98193,-43.19936` ➔ Para `del_pt_-22.98034,-43.20222`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.98193,-43.19936. Dentre 37 candidatas não visitadas, escolheu pt_-22.98034,-43.20222 com menor distância viária (747m). A 2ª melhor opção (pt_-22.98008,-43.20106) estava a 776m (+30m / +4%).
- **Progresso Acumulado**: 2.67 km · 6min 24s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.98034,-43.20222` | 747 m | 343 m | 2.18x | 1min 48s | 746.7 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.98008,-43.20106` | 776 m | 269 m | 2.89x | 1min 52s | 776.4 | +30 m | ❌ Descartado | +30m em relação ao vizinho mais próximo |
| 3 | `pt_-22.98151,-43.20370` | 782 m | 447 m | 1.75x | 1min 53s | 781.7 | +35 m | ❌ Descartado | +35m em relação ao vizinho mais próximo |
| 4 | `pt_-22.97931,-43.20113` | 836 m | 343 m | 2.44x | 2 min | 835.8 | +89 m | ❌ Descartado | +89m em relação ao vizinho mais próximo |
| 5 | `pt_-22.97928,-43.20085` | 864 m | 332 m | 2.60x | 2min 4s | 864.0 | +117 m | ❌ Descartado | +117m em relação ao vizinho mais próximo |
| 6 | `pt_-22.97890,-43.19950` | 1.01 km | 337 m | 2.99x | 2min 25s | 1007.1 | +260 m | ❌ Descartado | +260m em relação ao vizinho mais próximo |
| 7 | `pt_-22.97834,-43.19866` | 1.11 km | 405 m | 2.74x | 2min 40s | 1108.5 | +362 m | ❌ Descartado | +362m em relação ao vizinho mais próximo |
| 8 | `pt_-22.97750,-43.19710` | 1.32 km | 544 m | 2.43x | 3min 11s | 1324.3 | +578 m | ❌ Descartado | +578m em relação ao vizinho mais próximo |
| 9 | `pt_-22.97730,-43.19700` | 1.33 km | 568 m | 2.35x | 3min 12s | 1333.0 | +586 m | ❌ Descartado | +586m em relação ao vizinho mais próximo |
| 10 | `pt_-22.98154,-43.20528` | 1.62 km | 608 m | 2.67x | 3min 54s | 1623.8 | +877 m | ❌ Descartado | +877m em relação ao vizinho mais próximo |

#### Passo #15: De `del_pt_-22.98034,-43.20222` ➔ Para `del_pt_-22.97931,-43.20113`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.98034,-43.20222. Dentre 36 candidatas não visitadas, escolheu pt_-22.97931,-43.20113 com menor distância viária (284m). A 2ª melhor opção (pt_-22.97928,-43.20085) estava a 313m (+28m / +10%).
- **Progresso Acumulado**: 2.95 km · 7min 5s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.97931,-43.20113` | 284 m | 160 m | 1.78x | 41 s | 284.4 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.97928,-43.20085` | 313 m | 183 m | 1.71x | 45 s | 312.6 | +28 m | ❌ Descartado | +28m em relação ao vizinho mais próximo |
| 3 | `pt_-22.97890,-43.19950` | 456 m | 321 m | 1.42x | 1min 6s | 455.7 | +171 m | ❌ Descartado | +171m em relação ao vizinho mais próximo |
| 4 | `pt_-22.97834,-43.19866` | 557 m | 427 m | 1.30x | 1min 20s | 557.1 | +273 m | ❌ Descartado | +273m em relação ao vizinho mais próximo |
| 5 | `pt_-22.98008,-43.20106` | 696 m | 123 m | 5.65x | 1min 40s | 695.5 | +411 m | ❌ Descartado | +411m em relação ao vizinho mais próximo |
| 6 | `pt_-22.97750,-43.19710` | 773 m | 612 m | 1.26x | 1min 51s | 772.9 | +488 m | ❌ Descartado | +488m em relação ao vizinho mais próximo |
| 7 | `pt_-22.97730,-43.19700` | 782 m | 633 m | 1.23x | 1min 53s | 781.6 | +497 m | ❌ Descartado | +497m em relação ao vizinho mais próximo |
| 8 | `pt_-22.97452,-43.19929` | 1.10 km | 713 m | 1.54x | 2min 38s | 1100.0 | +816 m | ❌ Descartado | +816m em relação ao vizinho mais próximo |
| 9 | `pt_-22.98154,-43.20528` | 1.16 km | 340 m | 3.42x | 2min 48s | 1164.1 | +880 m | ❌ Descartado | +880m em relação ao vizinho mais próximo |
| 10 | `pt_-22.97355,-43.20157` | 1.23 km | 757 m | 1.62x | 2min 57s | 1226.2 | +942 m | ❌ Descartado | +942m em relação ao vizinho mais próximo |

#### Passo #16: De `del_pt_-22.97931,-43.20113` ➔ Para `del_pt_-22.97928,-43.20085`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.97931,-43.20113. Dentre 35 candidatas não visitadas, escolheu pt_-22.97928,-43.20085 com menor distância viária (28m). A 2ª melhor opção (pt_-22.97890,-43.19950) estava a 171m (+143m / +509%).
- **Progresso Acumulado**: 2.98 km · 7min 9s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.97928,-43.20085` | 28 m | 29 m | 0.97x | 4 s | 28.1 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.97890,-43.19950` | 171 m | 172 m | 1.00x | 25 s | 171.3 | +143 m | ❌ Descartado | +143m em relação ao vizinho mais próximo |
| 3 | `pt_-22.97834,-43.19866` | 273 m | 274 m | 0.99x | 39 s | 272.6 | +244 m | ❌ Descartado | +244m em relação ao vizinho mais próximo |
| 4 | `pt_-22.97750,-43.19710` | 488 m | 458 m | 1.07x | 1min 10s | 488.4 | +460 m | ❌ Descartado | +460m em relação ao vizinho mais próximo |
| 5 | `pt_-22.97730,-43.19700` | 497 m | 478 m | 1.04x | 1min 12s | 497.2 | +469 m | ❌ Descartado | +469m em relação ao vizinho mais próximo |
| 6 | `pt_-22.97452,-43.19929` | 816 m | 565 m | 1.44x | 1min 57s | 815.6 | +787 m | ❌ Descartado | +787m em relação ao vizinho mais próximo |
| 7 | `pt_-22.97355,-43.20157` | 942 m | 642 m | 1.47x | 2min 16s | 941.8 | +914 m | ❌ Descartado | +914m em relação ao vizinho mais próximo |
| 8 | `pt_-22.97265,-43.20391` | 1.23 km | 793 m | 1.55x | 2min 57s | 1228.8 | +1.20 km | ❌ Descartado | +1201m em relação ao vizinho mais próximo |
| 9 | `pt_-22.97300,-43.20444` | 1.29 km | 780 m | 1.66x | 3min 6s | 1294.6 | +1.27 km | ❌ Descartado | +1266m em relação ao vizinho mais próximo |
| 10 | `pt_-22.97330,-43.20560` | 1.41 km | 810 m | 1.75x | 3min 24s | 1414.7 | +1.39 km | ❌ Descartado | +1387m em relação ao vizinho mais próximo |

#### Passo #17: De `del_pt_-22.97928,-43.20085` ➔ Para `del_pt_-22.97890,-43.19950`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.97928,-43.20085. Dentre 34 candidatas não visitadas, escolheu pt_-22.97890,-43.19950 com menor distância viária (143m). A 2ª melhor opção (pt_-22.97834,-43.19866) estava a 244m (+101m / +71%).
- **Progresso Acumulado**: 3.12 km · 7min 30s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.97890,-43.19950` | 143 m | 144 m | 0.99x | 21 s | 143.1 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.97834,-43.19866` | 244 m | 247 m | 0.99x | 35 s | 244.5 | +101 m | ❌ Descartado | +101m em relação ao vizinho mais próximo |
| 3 | `pt_-22.97750,-43.19710` | 460 m | 432 m | 1.07x | 1min 6s | 460.3 | +317 m | ❌ Descartado | +317m em relação ao vizinho mais próximo |
| 4 | `pt_-22.97730,-43.19700` | 469 m | 451 m | 1.04x | 1min 8s | 469.0 | +326 m | ❌ Descartado | +326m em relação ao vizinho mais próximo |
| 5 | `pt_-22.97452,-43.19929` | 787 m | 553 m | 1.42x | 1min 53s | 787.4 | +644 m | ❌ Descartado | +644m em relação ao vizinho mais próximo |
| 6 | `pt_-22.97355,-43.20157` | 914 m | 641 m | 1.43x | 2min 12s | 913.6 | +771 m | ❌ Descartado | +771m em relação ao vizinho mais próximo |
| 7 | `pt_-22.97265,-43.20391` | 1.20 km | 801 m | 1.50x | 2min 53s | 1200.7 | +1.06 km | ❌ Descartado | +1058m em relação ao vizinho mais próximo |
| 8 | `pt_-22.97300,-43.20444` | 1.27 km | 790 m | 1.60x | 3min 2s | 1266.4 | +1.12 km | ❌ Descartado | +1123m em relação ao vizinho mais próximo |
| 9 | `pt_-22.97330,-43.20560` | 1.39 km | 824 m | 1.68x | 3min 20s | 1386.6 | +1.24 km | ❌ Descartado | +1243m em relação ao vizinho mais próximo |
| 10 | `pt_-22.97420,-43.20680` | 1.54 km | 831 m | 1.86x | 3min 42s | 1542.2 | +1.40 km | ❌ Descartado | +1399m em relação ao vizinho mais próximo |

#### Passo #18: De `del_pt_-22.97890,-43.19950` ➔ Para `del_pt_-22.97834,-43.19866`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.97890,-43.19950. Dentre 33 candidatas não visitadas, escolheu pt_-22.97834,-43.19866 com menor distância viária (101m). A 2ª melhor opção (pt_-22.97750,-43.19710) estava a 317m (+216m / +213%).
- **Progresso Acumulado**: 3.22 km · 7min 44s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.97834,-43.19866` | 101 m | 106 m | 0.96x | 15 s | 101.3 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.97750,-43.19710` | 317 m | 291 m | 1.09x | 46 s | 317.2 | +216 m | ❌ Descartado | +216m em relação ao vizinho mais próximo |
| 3 | `pt_-22.97730,-43.19700` | 326 m | 312 m | 1.04x | 47 s | 325.9 | +225 m | ❌ Descartado | +225m em relação ao vizinho mais próximo |
| 4 | `pt_-22.97511,-43.19847` | 1.48 km | 435 m | 3.40x | 3min 33s | 1480.1 | +1.38 km | ❌ Descartado | +1379m em relação ao vizinho mais próximo |
| 5 | `pt_-22.97452,-43.19929` | 1.57 km | 488 m | 3.22x | 3min 46s | 1572.0 | +1.47 km | ❌ Descartado | +1471m em relação ao vizinho mais próximo |
| 6 | `pt_-22.98154,-43.20528` | 1.58 km | 660 m | 2.39x | 3min 47s | 1577.6 | +1.48 km | ❌ Descartado | +1476m em relação ao vizinho mais próximo |
| 7 | `pt_-22.98151,-43.20370` | 1.74 km | 519 m | 3.35x | 4min 10s | 1738.5 | +1.64 km | ❌ Descartado | +1637m em relação ao vizinho mais próximo |
| 8 | `pt_-22.97355,-43.20157` | 1.82 km | 632 m | 2.88x | 4min 22s | 1822.6 | +1.72 km | ❌ Descartado | +1721m em relação ao vizinho mais próximo |
| 9 | `pt_-22.98008,-43.20106` | 2.05 km | 206 m | 9.94x | 4min 55s | 2047.3 | +1.95 km | ❌ Descartado | +1946m em relação ao vizinho mais próximo |
| 10 | `pt_-22.97265,-43.20391` | 2.11 km | 829 m | 2.54x | 5min 4s | 2109.6 | +2.01 km | ❌ Descartado | +2008m em relação ao vizinho mais próximo |

#### Passo #19: De `del_pt_-22.97834,-43.19866` ➔ Para `del_pt_-22.97750,-43.19710`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.97834,-43.19866. Dentre 32 candidatas não visitadas, escolheu pt_-22.97750,-43.19710 com menor distância viária (240m). A 2ª melhor opção (pt_-22.97730,-43.19700) estava a 249m (+9m / +4%).
- **Progresso Acumulado**: 3.46 km · 8min 19s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.97750,-43.19710` | 240 m | 185 m | 1.30x | 35 s | 240.2 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.97730,-43.19700` | 249 m | 206 m | 1.21x | 36 s | 249.0 | +9 m | ❌ Descartado | +9m em relação ao vizinho mais próximo |
| 3 | `pt_-22.97511,-43.19847` | 1.40 km | 360 m | 3.90x | 3min 22s | 1403.2 | +1.16 km | ❌ Descartado | +1163m em relação ao vizinho mais próximo |
| 4 | `pt_-22.97452,-43.19929` | 1.50 km | 430 m | 3.48x | 3min 35s | 1495.1 | +1.25 km | ❌ Descartado | +1255m em relação ao vizinho mais próximo |
| 5 | `pt_-22.98154,-43.20528` | 1.50 km | 765 m | 1.96x | 3min 36s | 1500.6 | +1.26 km | ❌ Descartado | +1260m em relação ao vizinho mais próximo |
| 6 | `pt_-22.98151,-43.20370` | 1.66 km | 625 m | 2.66x | 3min 59s | 1661.5 | +1.42 km | ❌ Descartado | +1421m em relação ao vizinho mais próximo |
| 7 | `pt_-22.97355,-43.20157` | 1.75 km | 610 m | 2.86x | 4min 11s | 1745.7 | +1.51 km | ❌ Descartado | +1505m em relação ao vizinho mais próximo |
| 8 | `pt_-22.98008,-43.20106` | 1.97 km | 312 m | 6.32x | 4min 44s | 1970.3 | +1.73 km | ❌ Descartado | +1730m em relação ao vizinho mais próximo |
| 9 | `pt_-22.97265,-43.20391` | 2.03 km | 830 m | 2.45x | 4min 53s | 2032.7 | +1.79 km | ❌ Descartado | +1792m em relação ao vizinho mais próximo |
| 10 | `pt_-22.97300,-43.20444` | 2.10 km | 839 m | 2.50x | 5min 2s | 2098.4 | +1.86 km | ❌ Descartado | +1858m em relação ao vizinho mais próximo |

#### Passo #20: De `del_pt_-22.97750,-43.19710` ➔ Para `del_pt_-22.97730,-43.19700`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.97750,-43.19710. Dentre 31 candidatas não visitadas, escolheu pt_-22.97730,-43.19700 com menor distância viária (9m). A 2ª melhor opção (pt_-22.97511,-43.19847) estava a 1545m (+1536m / +17551%).
- **Progresso Acumulado**: 3.47 km · 8min 20s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.97730,-43.19700` | 9 m | 25 m | 0.35x | 1 s | 8.8 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.97511,-43.19847` | 1.54 km | 300 m | 5.15x | 3min 42s | 1545.0 | +1.54 km | ❌ Descartado | +1536m em relação ao vizinho mais próximo |
| 3 | `pt_-22.97452,-43.19929` | 1.64 km | 401 m | 4.08x | 3min 56s | 1636.9 | +1.63 km | ❌ Descartado | +1628m em relação ao vizinho mais próximo |
| 4 | `pt_-22.98154,-43.20528` | 1.64 km | 950 m | 1.73x | 3min 57s | 1642.5 | +1.63 km | ❌ Descartado | +1634m em relação ao vizinho mais próximo |
| 5 | `pt_-22.98151,-43.20370` | 1.80 km | 810 m | 2.23x | 4min 20s | 1803.4 | +1.79 km | ❌ Descartado | +1795m em relação ao vizinho mais próximo |
| 6 | `pt_-22.97355,-43.20157` | 1.89 km | 634 m | 2.98x | 4min 32s | 1887.5 | +1.88 km | ❌ Descartado | +1879m em relação ao vizinho mais próximo |
| 7 | `pt_-22.98008,-43.20106` | 2.11 km | 496 m | 4.26x | 5min 4s | 2112.1 | +2.10 km | ❌ Descartado | +2103m em relação ao vizinho mais próximo |
| 8 | `pt_-22.97265,-43.20391` | 2.17 km | 882 m | 2.47x | 5min 13s | 2174.5 | +2.17 km | ❌ Descartado | +2166m em relação ao vizinho mais próximo |
| 9 | `pt_-22.97300,-43.20444` | 2.24 km | 903 m | 2.48x | 5min 23s | 2240.3 | +2.23 km | ❌ Descartado | +2232m em relação ao vizinho mais próximo |
| 10 | `pt_-22.97330,-43.20560` | 2.36 km | 988 m | 2.39x | 5min 40s | 2360.4 | +2.35 km | ❌ Descartado | +2352m em relação ao vizinho mais próximo |

#### Passo #21: De `del_pt_-22.97730,-43.19700` ➔ Para `del_pt_-22.97511,-43.19847`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.97730,-43.19700. Dentre 30 candidatas não visitadas, escolheu pt_-22.97511,-43.19847 com menor distância viária (1554m). A 2ª melhor opção (pt_-22.97452,-43.19929) estava a 1646m (+92m / +6%).
- **Progresso Acumulado**: 5.03 km · 12min 4s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.97511,-43.19847` | 1.55 km | 286 m | 5.43x | 3min 44s | 1553.7 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.97452,-43.19929` | 1.65 km | 389 m | 4.23x | 3min 57s | 1645.6 | +92 m | ❌ Descartado | +92m em relação ao vizinho mais próximo |
| 3 | `pt_-22.98154,-43.20528` | 1.65 km | 970 m | 1.70x | 3min 58s | 1651.2 | +97 m | ❌ Descartado | +97m em relação ao vizinho mais próximo |
| 4 | `pt_-22.98151,-43.20370` | 1.81 km | 831 m | 2.18x | 4min 21s | 1812.1 | +258 m | ❌ Descartado | +258m em relação ao vizinho mais próximo |
| 5 | `pt_-22.97355,-43.20157` | 1.90 km | 627 m | 3.02x | 4min 33s | 1896.2 | +343 m | ❌ Descartado | +343m em relação ao vizinho mais próximo |
| 6 | `pt_-22.98008,-43.20106` | 2.12 km | 518 m | 4.09x | 5min 5s | 2120.9 | +567 m | ❌ Descartado | +567m em relação ao vizinho mais próximo |
| 7 | `pt_-22.97265,-43.20391` | 2.18 km | 877 m | 2.49x | 5min 14s | 2183.3 | +630 m | ❌ Descartado | +630m em relação ao vizinho mais próximo |
| 8 | `pt_-22.97300,-43.20444` | 2.25 km | 900 m | 2.50x | 5min 24s | 2249.0 | +695 m | ❌ Descartado | +695m em relação ao vizinho mais próximo |
| 9 | `pt_-22.97330,-43.20560` | 2.37 km | 987 m | 2.40x | 5min 41s | 2369.2 | +815 m | ❌ Descartado | +815m em relação ao vizinho mais próximo |
| 10 | `pt_-22.97420,-43.20680` | 2.52 km | 1.06 km | 2.38x | 6min 4s | 2524.8 | +971 m | ❌ Descartado | +971m em relação ao vizinho mais próximo |

#### Passo #22: De `del_pt_-22.97511,-43.19847` ➔ Para `del_pt_-22.97452,-43.19929`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.97511,-43.19847. Dentre 29 candidatas não visitadas, escolheu pt_-22.97452,-43.19929 com menor distância viária (160m). A 2ª melhor opção (pt_-22.97355,-43.20157) estava a 410m (+251m / +157%).
- **Progresso Acumulado**: 5.19 km · 12min 27s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.97452,-43.19929` | 160 m | 107 m | 1.49x | 23 s | 159.6 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.97355,-43.20157` | 410 m | 362 m | 1.13x | 59 s | 410.2 | +251 m | ❌ Descartado | +251m em relação ao vizinho mais próximo |
| 3 | `pt_-22.97265,-43.20391` | 697 m | 621 m | 1.12x | 1min 40s | 697.3 | +538 m | ❌ Descartado | +538m em relação ao vizinho mais próximo |
| 4 | `pt_-22.97300,-43.20444` | 763 m | 655 m | 1.16x | 1min 50s | 763.0 | +603 m | ❌ Descartado | +603m em relação ao vizinho mais próximo |
| 5 | `pt_-22.97330,-43.20560` | 883 m | 757 m | 1.17x | 2min 7s | 883.2 | +724 m | ❌ Descartado | +724m em relação ao vizinho mais próximo |
| 6 | `pt_-22.97420,-43.20680` | 1.04 km | 859 m | 1.21x | 2min 30s | 1038.8 | +879 m | ❌ Descartado | +879m em relação ao vizinho mais próximo |
| 7 | `pt_-22.97210,-43.20740` | 1.39 km | 974 m | 1.42x | 3min 20s | 1385.8 | +1.23 km | ❌ Descartado | +1226m em relação ao vizinho mais próximo |
| 8 | `pt_-22.97150,-43.20710` | 1.46 km | 971 m | 1.50x | 3min 30s | 1458.5 | +1.30 km | ❌ Descartado | +1299m em relação ao vizinho mais próximo |
| 9 | `pt_-22.97008,-43.20607` | 1.69 km | 959 m | 1.76x | 4min 3s | 1688.3 | +1.53 km | ❌ Descartado | +1529m em relação ao vizinho mais próximo |
| 10 | `pt_-22.96985,-43.20574` | 1.73 km | 947 m | 1.83x | 4min 9s | 1729.5 | +1.57 km | ❌ Descartado | +1570m em relação ao vizinho mais próximo |

#### Passo #23: De `del_pt_-22.97452,-43.19929` ➔ Para `del_pt_-22.97355,-43.20157`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.97452,-43.19929. Dentre 28 candidatas não visitadas, escolheu pt_-22.97355,-43.20157 com menor distância viária (273m). A 2ª melhor opção (pt_-22.97265,-43.20391) estava a 560m (+287m / +105%).
- **Progresso Acumulado**: 5.46 km · 13min 6s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.97355,-43.20157` | 273 m | 257 m | 1.06x | 39 s | 273.5 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.97265,-43.20391` | 560 m | 516 m | 1.09x | 1min 21s | 560.5 | +287 m | ❌ Descartado | +287m em relação ao vizinho mais próximo |
| 3 | `pt_-22.97300,-43.20444` | 626 m | 553 m | 1.13x | 1min 30s | 626.2 | +353 m | ❌ Descartado | +353m em relação ao vizinho mais próximo |
| 4 | `pt_-22.97330,-43.20560` | 746 m | 660 m | 1.13x | 1min 47s | 746.4 | +473 m | ❌ Descartado | +473m em relação ao vizinho mais próximo |
| 5 | `pt_-22.97420,-43.20680` | 902 m | 769 m | 1.17x | 2min 10s | 902.0 | +629 m | ❌ Descartado | +629m em relação ao vizinho mais próximo |
| 6 | `pt_-22.97210,-43.20740` | 1.25 km | 872 m | 1.43x | 2min 60s | 1249.1 | +976 m | ❌ Descartado | +976m em relação ao vizinho mais próximo |
| 7 | `pt_-22.97150,-43.20710` | 1.32 km | 867 m | 1.52x | 3min 10s | 1321.7 | +1.05 km | ❌ Descartado | +1048m em relação ao vizinho mais próximo |
| 8 | `pt_-22.97008,-43.20607` | 1.55 km | 852 m | 1.82x | 3min 43s | 1551.5 | +1.28 km | ❌ Descartado | +1278m em relação ao vizinho mais próximo |
| 9 | `pt_-22.96985,-43.20574` | 1.59 km | 839 m | 1.90x | 3min 49s | 1592.8 | +1.32 km | ❌ Descartado | +1319m em relação ao vizinho mais próximo |
| 10 | `pt_-22.96942,-43.20512` | 1.68 km | 823 m | 2.05x | 4min 3s | 1684.2 | +1.41 km | ❌ Descartado | +1411m em relação ao vizinho mais próximo |

#### Passo #24: De `del_pt_-22.97355,-43.20157` ➔ Para `del_pt_-22.97265,-43.20391`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.97355,-43.20157. Dentre 27 candidatas não visitadas, escolheu pt_-22.97265,-43.20391 com menor distância viária (287m). A 2ª melhor opção (pt_-22.97300,-43.20444) estava a 353m (+66m / +23%).
- **Progresso Acumulado**: 5.75 km · 13min 48s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.97265,-43.20391` | 287 m | 260 m | 1.10x | 41 s | 287.0 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.97300,-43.20444` | 353 m | 300 m | 1.18x | 51 s | 352.8 | +66 m | ❌ Descartado | +66m em relação ao vizinho mais próximo |
| 3 | `pt_-22.97330,-43.20560` | 473 m | 413 m | 1.15x | 1min 8s | 472.9 | +186 m | ❌ Descartado | +186m em relação ao vizinho mais próximo |
| 4 | `pt_-22.97420,-43.20680` | 629 m | 540 m | 1.16x | 1min 31s | 628.6 | +342 m | ❌ Descartado | +342m em relação ao vizinho mais próximo |
| 5 | `pt_-22.97210,-43.20740` | 976 m | 618 m | 1.58x | 2min 20s | 975.6 | +689 m | ❌ Descartado | +689m em relação ao vizinho mais próximo |
| 6 | `pt_-22.97150,-43.20710` | 1.05 km | 610 m | 1.72x | 2min 31s | 1048.2 | +761 m | ❌ Descartado | +761m em relação ao vizinho mais próximo |
| 7 | `pt_-22.97008,-43.20607` | 1.28 km | 601 m | 2.13x | 3min 4s | 1278.1 | +991 m | ❌ Descartado | +991m em relação ao vizinho mais próximo |
| 8 | `pt_-22.96985,-43.20574` | 1.32 km | 593 m | 2.22x | 3min 10s | 1319.3 | +1.03 km | ❌ Descartado | +1032m em relação ao vizinho mais próximo |
| 9 | `pt_-22.96942,-43.20512` | 1.41 km | 586 m | 2.41x | 3min 23s | 1410.8 | +1.12 km | ❌ Descartado | +1124m em relação ao vizinho mais próximo |
| 10 | `pt_-22.96897,-43.20484` | 1.46 km | 610 m | 2.40x | 3min 31s | 1463.9 | +1.18 km | ❌ Descartado | +1177m em relação ao vizinho mais próximo |

#### Passo #25: De `del_pt_-22.97265,-43.20391` ➔ Para `del_pt_-22.97300,-43.20444`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.97265,-43.20391. Dentre 26 candidatas não visitadas, escolheu pt_-22.97300,-43.20444 com menor distância viária (66m). A 2ª melhor opção (pt_-22.97330,-43.20560) estava a 186m (+120m / +183%).
- **Progresso Acumulado**: 5.81 km · 13min 57s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.97300,-43.20444` | 66 m | 66 m | 1.00x | 9 s | 65.7 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.97330,-43.20560` | 186 m | 187 m | 0.99x | 27 s | 185.9 | +120 m | ❌ Descartado | +120m em relação ao vizinho mais próximo |
| 3 | `pt_-22.97420,-43.20680` | 342 m | 342 m | 1.00x | 49 s | 341.5 | +276 m | ❌ Descartado | +276m em relação ao vizinho mais próximo |
| 4 | `pt_-22.97210,-43.20740` | 689 m | 362 m | 1.90x | 1min 39s | 688.6 | +623 m | ❌ Descartado | +623m em relação ao vizinho mais próximo |
| 5 | `pt_-22.97150,-43.20710` | 761 m | 350 m | 2.17x | 1min 50s | 761.2 | +695 m | ❌ Descartado | +695m em relação ao vizinho mais próximo |
| 6 | `pt_-22.97008,-43.20607` | 991 m | 362 m | 2.74x | 2min 23s | 991.0 | +925 m | ❌ Descartado | +925m em relação ao vizinho mais próximo |
| 7 | `pt_-22.96985,-43.20574` | 1.03 km | 363 m | 2.84x | 2min 29s | 1032.3 | +967 m | ❌ Descartado | +967m em relação ao vizinho mais próximo |
| 8 | `pt_-22.96942,-43.20512` | 1.12 km | 380 m | 2.96x | 2min 42s | 1123.7 | +1.06 km | ❌ Descartado | +1058m em relação ao vizinho mais próximo |
| 9 | `pt_-22.96897,-43.20484` | 1.18 km | 420 m | 2.80x | 2min 49s | 1176.9 | +1.11 km | ❌ Descartado | +1111m em relação ao vizinho mais próximo |
| 10 | `pt_-22.96702,-43.20313` | 1.45 km | 631 m | 2.29x | 3min 28s | 1446.4 | +1.38 km | ❌ Descartado | +1381m em relação ao vizinho mais próximo |

#### Passo #26: De `del_pt_-22.97300,-43.20444` ➔ Para `del_pt_-22.97330,-43.20560`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.97300,-43.20444. Dentre 25 candidatas não visitadas, escolheu pt_-22.97330,-43.20560 com menor distância viária (120m). A 2ª melhor opção (pt_-22.97420,-43.20680) estava a 276m (+156m / +129%).
- **Progresso Acumulado**: 5.93 km · 14min 14s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.97330,-43.20560` | 120 m | 123 m | 0.98x | 17 s | 120.2 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.97420,-43.20680` | 276 m | 276 m | 1.00x | 40 s | 275.8 | +156 m | ❌ Descartado | +156m em relação ao vizinho mais próximo |
| 3 | `pt_-22.97210,-43.20740` | 623 m | 319 m | 1.95x | 1min 30s | 622.9 | +503 m | ❌ Descartado | +503m em relação ao vizinho mais próximo |
| 4 | `pt_-22.97150,-43.20710` | 695 m | 319 m | 2.18x | 1min 40s | 695.5 | +575 m | ❌ Descartado | +575m em relação ao vizinho mais próximo |
| 5 | `pt_-22.97008,-43.20607` | 925 m | 365 m | 2.54x | 2min 13s | 925.3 | +805 m | ❌ Descartado | +805m em relação ao vizinho mais próximo |
| 6 | `pt_-22.96985,-43.20574` | 967 m | 374 m | 2.58x | 2min 19s | 966.5 | +846 m | ❌ Descartado | +846m em relação ao vizinho mais próximo |
| 7 | `pt_-22.96942,-43.20512` | 1.06 km | 404 m | 2.62x | 2min 32s | 1058.0 | +938 m | ❌ Descartado | +938m em relação ao vizinho mais próximo |
| 8 | `pt_-22.96897,-43.20484` | 1.11 km | 450 m | 2.47x | 2min 40s | 1111.1 | +991 m | ❌ Descartado | +991m em relação ao vizinho mais próximo |
| 9 | `pt_-22.96702,-43.20313` | 1.38 km | 678 m | 2.04x | 3min 19s | 1380.7 | +1.26 km | ❌ Descartado | +1261m em relação ao vizinho mais próximo |
| 10 | `pt_-22.96749,-43.20281` | 1.42 km | 635 m | 2.23x | 3min 24s | 1418.8 | +1.30 km | ❌ Descartado | +1299m em relação ao vizinho mais próximo |

#### Passo #27: De `del_pt_-22.97330,-43.20560` ➔ Para `del_pt_-22.97420,-43.20680`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.97330,-43.20560. Dentre 24 candidatas não visitadas, escolheu pt_-22.97420,-43.20680 com menor distância viária (156m). A 2ª melhor opção (pt_-22.97210,-43.20740) estava a 503m (+347m / +223%).
- **Progresso Acumulado**: 6.09 km · 14min 37s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.97420,-43.20680` | 156 m | 158 m | 0.98x | 22 s | 155.6 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.97210,-43.20740` | 503 m | 228 m | 2.20x | 1min 12s | 502.7 | +347 m | ❌ Descartado | +347m em relação ao vizinho mais próximo |
| 3 | `pt_-22.97150,-43.20710` | 575 m | 252 m | 2.28x | 1min 23s | 575.3 | +420 m | ❌ Descartado | +420m em relação ao vizinho mais próximo |
| 4 | `pt_-22.97008,-43.20607` | 805 m | 362 m | 2.22x | 1min 56s | 805.1 | +649 m | ❌ Descartado | +649m em relação ao vizinho mais próximo |
| 5 | `pt_-22.96985,-43.20574` | 846 m | 384 m | 2.20x | 2min 2s | 846.3 | +691 m | ❌ Descartado | +691m em relação ao vizinho mais próximo |
| 6 | `pt_-22.96942,-43.20512` | 938 m | 434 m | 2.16x | 2min 15s | 937.8 | +782 m | ❌ Descartado | +782m em relação ao vizinho mais próximo |
| 7 | `pt_-22.96897,-43.20484` | 991 m | 488 m | 2.03x | 2min 23s | 991.0 | +835 m | ❌ Descartado | +835m em relação ao vizinho mais próximo |
| 8 | `pt_-22.96702,-43.20313` | 1.26 km | 743 m | 1.70x | 3min 2s | 1260.5 | +1.10 km | ❌ Descartado | +1105m em relação ao vizinho mais próximo |
| 9 | `pt_-22.96749,-43.20281` | 1.30 km | 706 m | 1.84x | 3min 7s | 1298.6 | +1.14 km | ❌ Descartado | +1143m em relação ao vizinho mais próximo |
| 10 | `pt_-22.96704,-43.20240` | 1.36 km | 770 m | 1.77x | 3min 16s | 1363.6 | +1.21 km | ❌ Descartado | +1208m em relação ao vizinho mais próximo |

#### Passo #28: De `del_pt_-22.97420,-43.20680` ➔ Para `del_pt_-22.97210,-43.20740`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.97420,-43.20680. Dentre 23 candidatas não visitadas, escolheu pt_-22.97210,-43.20740 com menor distância viária (347m). A 2ª melhor opção (pt_-22.97150,-43.20710) estava a 420m (+73m / +21%).
- **Progresso Acumulado**: 6.44 km · 15min 27s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.97210,-43.20740` | 347 m | 242 m | 1.43x | 50 s | 347.1 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.97150,-43.20710` | 420 m | 302 m | 1.39x | 1 min | 419.7 | +73 m | ❌ Descartado | +73m em relação ao vizinho mais próximo |
| 3 | `pt_-22.97008,-43.20607` | 649 m | 464 m | 1.40x | 1min 34s | 649.5 | +302 m | ❌ Descartado | +302m em relação ao vizinho mais próximo |
| 4 | `pt_-22.96985,-43.20574` | 691 m | 495 m | 1.40x | 1min 39s | 690.7 | +344 m | ❌ Descartado | +344m em relação ao vizinho mais próximo |
| 5 | `pt_-22.96942,-43.20512` | 782 m | 558 m | 1.40x | 1min 53s | 782.2 | +435 m | ❌ Descartado | +435m em relação ao vizinho mais próximo |
| 6 | `pt_-22.96897,-43.20484` | 835 m | 615 m | 1.36x | 2 min | 835.3 | +488 m | ❌ Descartado | +488m em relação ao vizinho mais próximo |
| 7 | `pt_-22.96702,-43.20313` | 1.10 km | 882 m | 1.25x | 2min 39s | 1104.9 | +758 m | ❌ Descartado | +758m em relação ao vizinho mais próximo |
| 8 | `pt_-22.96749,-43.20281` | 1.14 km | 850 m | 1.34x | 2min 45s | 1143.0 | +796 m | ❌ Descartado | +796m em relação ao vizinho mais próximo |
| 9 | `pt_-22.96704,-43.20240` | 1.21 km | 915 m | 1.32x | 2min 54s | 1208.0 | +861 m | ❌ Descartado | +861m em relação ao vizinho mais próximo |
| 10 | `pt_-22.96545,-43.20256` | 1.30 km | 1.06 km | 1.23x | 3min 8s | 1304.8 | +958 m | ❌ Descartado | +958m em relação ao vizinho mais próximo |

#### Passo #29: De `del_pt_-22.97210,-43.20740` ➔ Para `del_pt_-22.97150,-43.20710`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.97210,-43.20740. Dentre 22 candidatas não visitadas, escolheu pt_-22.97150,-43.20710 com menor distância viária (73m). A 2ª melhor opção (pt_-22.97008,-43.20607) estava a 674m (+601m / +828%).
- **Progresso Acumulado**: 6.51 km · 15min 37s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.97150,-43.20710` | 73 m | 73 m | 0.99x | 10 s | 72.6 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.97008,-43.20607` | 674 m | 263 m | 2.56x | 1min 37s | 673.9 | +601 m | ❌ Descartado | +601m em relação ao vizinho mais próximo |
| 3 | `pt_-22.96985,-43.20574` | 715 m | 302 m | 2.37x | 1min 43s | 715.1 | +642 m | ❌ Descartado | +642m em relação ao vizinho mais próximo |
| 4 | `pt_-22.96942,-43.20512` | 807 m | 378 m | 2.13x | 1min 56s | 806.6 | +734 m | ❌ Descartado | +734m em relação ao vizinho mais próximo |
| 5 | `pt_-22.96897,-43.20484` | 860 m | 436 m | 1.97x | 2min 4s | 859.7 | +787 m | ❌ Descartado | +787m em relação ao vizinho mais próximo |
| 6 | `pt_-22.96702,-43.20313` | 1.13 km | 715 m | 1.58x | 2min 43s | 1129.3 | +1.06 km | ❌ Descartado | +1057m em relação ao vizinho mais próximo |
| 7 | `pt_-22.96749,-43.20281` | 1.17 km | 695 m | 1.68x | 2min 48s | 1167.4 | +1.09 km | ❌ Descartado | +1095m em relação ao vizinho mais próximo |
| 8 | `pt_-22.96704,-43.20240` | 1.23 km | 761 m | 1.62x | 2min 57s | 1232.4 | +1.16 km | ❌ Descartado | +1160m em relação ao vizinho mais próximo |
| 9 | `pt_-22.96545,-43.20256` | 1.33 km | 890 m | 1.49x | 3min 11s | 1329.2 | +1.26 km | ❌ Descartado | +1257m em relação ao vizinho mais próximo |
| 10 | `pt_-22.96537,-43.20255` | 1.34 km | 898 m | 1.49x | 3min 13s | 1338.0 | +1.27 km | ❌ Descartado | +1265m em relação ao vizinho mais próximo |

#### Passo #30: De `del_pt_-22.97150,-43.20710` ➔ Para `del_pt_-22.97008,-43.20607`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.97150,-43.20710. Dentre 21 candidatas não visitadas, escolheu pt_-22.97008,-43.20607 com menor distância viária (746m). A 2ª melhor opção (pt_-22.96985,-43.20574) estava a 788m (+41m / +6%).
- **Progresso Acumulado**: 7.25 km · 17min 25s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.97008,-43.20607` | 746 m | 190 m | 3.93x | 1min 47s | 746.5 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.96985,-43.20574` | 788 m | 230 m | 3.42x | 1min 53s | 787.7 | +41 m | ❌ Descartado | +41m em relação ao vizinho mais próximo |
| 3 | `pt_-22.96942,-43.20512` | 879 m | 307 m | 2.86x | 2min 7s | 879.2 | +133 m | ❌ Descartado | +133m em relação ao vizinho mais próximo |
| 4 | `pt_-22.96897,-43.20484` | 932 m | 364 m | 2.56x | 2min 14s | 932.3 | +186 m | ❌ Descartado | +186m em relação ao vizinho mais próximo |
| 5 | `pt_-22.96702,-43.20313` | 1.20 km | 643 m | 1.87x | 2min 53s | 1201.9 | +455 m | ❌ Descartado | +455m em relação ao vizinho mais próximo |
| 6 | `pt_-22.96749,-43.20281` | 1.24 km | 626 m | 1.98x | 2min 59s | 1240.0 | +494 m | ❌ Descartado | +494m em relação ao vizinho mais próximo |
| 7 | `pt_-22.96704,-43.20240` | 1.30 km | 691 m | 1.89x | 3min 8s | 1305.0 | +559 m | ❌ Descartado | +559m em relação ao vizinho mais próximo |
| 8 | `pt_-22.96545,-43.20256` | 1.40 km | 818 m | 1.71x | 3min 22s | 1401.8 | +655 m | ❌ Descartado | +655m em relação ao vizinho mais próximo |
| 9 | `pt_-22.96537,-43.20255` | 1.41 km | 826 m | 1.71x | 3min 23s | 1410.6 | +664 m | ❌ Descartado | +664m em relação ao vizinho mais próximo |
| 10 | `pt_-22.96367,-43.20284` | 1.60 km | 974 m | 1.64x | 3min 51s | 1601.8 | +855 m | ❌ Descartado | +855m em relação ao vizinho mais próximo |

#### Passo #31: De `del_pt_-22.97008,-43.20607` ➔ Para `del_pt_-22.96985,-43.20574`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.97008,-43.20607. Dentre 20 candidatas não visitadas, escolheu pt_-22.96985,-43.20574 com menor distância viária (41m). A 2ª melhor opção (pt_-22.96942,-43.20512) estava a 133m (+91m / +222%).
- **Progresso Acumulado**: 7.30 km · 17min 31s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.96985,-43.20574` | 41 m | 42 m | 0.98x | 6 s | 41.2 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.96942,-43.20512` | 133 m | 121 m | 1.10x | 19 s | 132.7 | +91 m | ❌ Descartado | +91m em relação ao vizinho mais próximo |
| 3 | `pt_-22.96897,-43.20484` | 186 m | 176 m | 1.06x | 27 s | 185.8 | +145 m | ❌ Descartado | +145m em relação ao vizinho mais próximo |
| 4 | `pt_-22.96702,-43.20313` | 455 m | 454 m | 1.00x | 1min 6s | 455.4 | +414 m | ❌ Descartado | +414m em relação ao vizinho mais próximo |
| 5 | `pt_-22.96749,-43.20281` | 494 m | 441 m | 1.12x | 1min 11s | 493.5 | +452 m | ❌ Descartado | +452m em relação ao vizinho mais próximo |
| 6 | `pt_-22.96704,-43.20240` | 559 m | 506 m | 1.10x | 1min 20s | 558.5 | +517 m | ❌ Descartado | +517m em relação ao vizinho mais próximo |
| 7 | `pt_-22.96545,-43.20256` | 655 m | 628 m | 1.04x | 1min 34s | 655.3 | +614 m | ❌ Descartado | +614m em relação ao vizinho mais próximo |
| 8 | `pt_-22.96537,-43.20255` | 664 m | 636 m | 1.04x | 1min 36s | 664.2 | +623 m | ❌ Descartado | +623m em relação ao vizinho mais próximo |
| 9 | `pt_-22.96367,-43.20284` | 855 m | 786 m | 1.09x | 2min 3s | 855.4 | +814 m | ❌ Descartado | +814m em relação ao vizinho mais próximo |
| 10 | `pt_-22.96330,-43.20260` | 893 m | 833 m | 1.07x | 2min 9s | 892.9 | +852 m | ❌ Descartado | +852m em relação ao vizinho mais próximo |

#### Passo #32: De `del_pt_-22.96985,-43.20574` ➔ Para `del_pt_-22.96942,-43.20512`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.96985,-43.20574. Dentre 19 candidatas não visitadas, escolheu pt_-22.96942,-43.20512 com menor distância viária (91m). A 2ª melhor opção (pt_-22.96897,-43.20484) estava a 145m (+53m / +58%).
- **Progresso Acumulado**: 7.39 km · 17min 44s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.96942,-43.20512` | 91 m | 79 m | 1.16x | 13 s | 91.5 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.96897,-43.20484` | 145 m | 135 m | 1.07x | 21 s | 144.6 | +53 m | ❌ Descartado | +53m em relação ao vizinho mais próximo |
| 3 | `pt_-22.96702,-43.20313` | 414 m | 413 m | 1.00x | 60 s | 414.2 | +323 m | ❌ Descartado | +323m em relação ao vizinho mais próximo |
| 4 | `pt_-22.96749,-43.20281` | 452 m | 399 m | 1.13x | 1min 5s | 452.3 | +361 m | ❌ Descartado | +361m em relação ao vizinho mais próximo |
| 5 | `pt_-22.96704,-43.20240` | 517 m | 464 m | 1.11x | 1min 14s | 517.3 | +426 m | ❌ Descartado | +426m em relação ao vizinho mais próximo |
| 6 | `pt_-22.96545,-43.20256` | 614 m | 588 m | 1.04x | 1min 28s | 614.1 | +523 m | ❌ Descartado | +523m em relação ao vizinho mais próximo |
| 7 | `pt_-22.96537,-43.20255` | 623 m | 596 m | 1.05x | 1min 30s | 622.9 | +531 m | ❌ Descartado | +531m em relação ao vizinho mais próximo |
| 8 | `pt_-22.96367,-43.20284` | 814 m | 749 m | 1.09x | 1min 57s | 814.1 | +723 m | ❌ Descartado | +723m em relação ao vizinho mais próximo |
| 9 | `pt_-22.96330,-43.20260` | 852 m | 796 m | 1.07x | 2min 3s | 851.7 | +760 m | ❌ Descartado | +760m em relação ao vizinho mais próximo |
| 10 | `pt_-22.96350,-43.20298` | 886 m | 761 m | 1.16x | 2min 8s | 886.1 | +795 m | ❌ Descartado | +795m em relação ao vizinho mais próximo |

#### Passo #33: De `del_pt_-22.96942,-43.20512` ➔ Para `del_pt_-22.96897,-43.20484`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.96942,-43.20512. Dentre 18 candidatas não visitadas, escolheu pt_-22.96897,-43.20484 com menor distância viária (105m). A 2ª melhor opção (pt_-22.96702,-43.20313) estava a 374m (+270m / +257%).
- **Progresso Acumulado**: 7.49 km · 17min 59s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.96897,-43.20484` | 105 m | 58 m | 1.81x | 15 s | 104.9 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.96702,-43.20313` | 374 m | 336 m | 1.11x | 54 s | 374.5 | +270 m | ❌ Descartado | +270m em relação ao vizinho mais próximo |
| 3 | `pt_-22.96749,-43.20281` | 413 m | 320 m | 1.29x | 59 s | 412.6 | +308 m | ❌ Descartado | +308m em relação ao vizinho mais próximo |
| 4 | `pt_-22.96704,-43.20240` | 478 m | 385 m | 1.24x | 1min 9s | 477.6 | +373 m | ❌ Descartado | +373m em relação ao vizinho mais próximo |
| 5 | `pt_-22.96545,-43.20256` | 574 m | 514 m | 1.12x | 1min 23s | 574.4 | +469 m | ❌ Descartado | +469m em relação ao vizinho mais próximo |
| 6 | `pt_-22.96537,-43.20255` | 583 m | 522 m | 1.12x | 1min 24s | 583.2 | +478 m | ❌ Descartado | +478m em relação ao vizinho mais próximo |
| 7 | `pt_-22.96367,-43.20284` | 774 m | 681 m | 1.14x | 1min 52s | 774.4 | +670 m | ❌ Descartado | +670m em relação ao vizinho mais próximo |
| 8 | `pt_-22.96330,-43.20260` | 812 m | 728 m | 1.12x | 1min 57s | 812.0 | +707 m | ❌ Descartado | +707m em relação ao vizinho mais próximo |
| 9 | `pt_-22.96350,-43.20298` | 846 m | 694 m | 1.22x | 2min 2s | 846.4 | +742 m | ❌ Descartado | +742m em relação ao vizinho mais próximo |
| 10 | `pt_-22.96404,-43.20285` | 907 m | 642 m | 1.41x | 2min 11s | 907.3 | +802 m | ❌ Descartado | +802m em relação ao vizinho mais próximo |

#### Passo #34: De `del_pt_-22.96897,-43.20484` ➔ Para `del_pt_-22.96702,-43.20313`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.96897,-43.20484. Dentre 17 candidatas não visitadas, escolheu pt_-22.96702,-43.20313 com menor distância viária (298m). A 2ª melhor opção (pt_-22.96749,-43.20281) estava a 336m (+38m / +13%).
- **Progresso Acumulado**: 7.79 km · 18min 42s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.96702,-43.20313` | 298 m | 279 m | 1.07x | 43 s | 298.2 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.96749,-43.20281` | 336 m | 265 m | 1.27x | 48 s | 336.3 | +38 m | ❌ Descartado | +38m em relação ao vizinho mais próximo |
| 3 | `pt_-22.96704,-43.20240` | 401 m | 329 m | 1.22x | 58 s | 401.3 | +103 m | ❌ Descartado | +103m em relação ao vizinho mais próximo |
| 4 | `pt_-22.96545,-43.20256` | 498 m | 455 m | 1.09x | 1min 12s | 498.1 | +200 m | ❌ Descartado | +200m em relação ao vizinho mais próximo |
| 5 | `pt_-22.96537,-43.20255` | 507 m | 464 m | 1.09x | 1min 13s | 506.9 | +209 m | ❌ Descartado | +209m em relação ao vizinho mais próximo |
| 6 | `pt_-22.96367,-43.20284` | 698 m | 624 m | 1.12x | 1min 41s | 698.2 | +400 m | ❌ Descartado | +400m em relação ao vizinho mais próximo |
| 7 | `pt_-22.96330,-43.20260` | 736 m | 671 m | 1.10x | 1min 46s | 735.7 | +437 m | ❌ Descartado | +437m em relação ao vizinho mais próximo |
| 8 | `pt_-22.96350,-43.20298` | 770 m | 637 m | 1.21x | 1min 51s | 770.1 | +472 m | ❌ Descartado | +472m em relação ao vizinho mais próximo |
| 9 | `pt_-22.96404,-43.20285` | 831 m | 584 m | 1.42x | 1min 60s | 831.0 | +533 m | ❌ Descartado | +533m em relação ao vizinho mais próximo |
| 10 | `pt_-22.96422,-43.20280` | 851 m | 568 m | 1.50x | 2min 3s | 851.4 | +553 m | ❌ Descartado | +553m em relação ao vizinho mais próximo |

#### Passo #35: De `del_pt_-22.96702,-43.20313` ➔ Para `del_pt_-22.96704,-43.20240`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.96702,-43.20313. Dentre 16 candidatas não visitadas, escolheu pt_-22.96704,-43.20240 com menor distância viária (103m). A 2ª melhor opção (pt_-22.96545,-43.20256) estava a 200m (+97m / +94%).
- **Progresso Acumulado**: 7.89 km · 18min 57s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.96704,-43.20240` | 103 m | 75 m | 1.37x | 15 s | 103.1 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.96545,-43.20256` | 200 m | 184 m | 1.09x | 29 s | 199.9 | +97 m | ❌ Descartado | +97m em relação ao vizinho mais próximo |
| 3 | `pt_-22.96537,-43.20255` | 209 m | 193 m | 1.08x | 30 s | 208.7 | +106 m | ❌ Descartado | +106m em relação ao vizinho mais próximo |
| 4 | `pt_-22.96367,-43.20284` | 400 m | 374 m | 1.07x | 58 s | 400.0 | +297 m | ❌ Descartado | +297m em relação ao vizinho mais próximo |
| 5 | `pt_-22.96330,-43.20260` | 437 m | 417 m | 1.05x | 1min 3s | 437.5 | +334 m | ❌ Descartado | +334m em relação ao vizinho mais próximo |
| 6 | `pt_-22.96350,-43.20298` | 750 m | 391 m | 1.92x | 1min 48s | 750.5 | +647 m | ❌ Descartado | +647m em relação ao vizinho mais próximo |
| 7 | `pt_-22.96404,-43.20285` | 811 m | 332 m | 2.44x | 1min 57s | 811.4 | +708 m | ❌ Descartado | +708m em relação ao vizinho mais próximo |
| 8 | `pt_-22.96422,-43.20280` | 832 m | 313 m | 2.66x | 1min 60s | 831.8 | +729 m | ❌ Descartado | +729m em relação ao vizinho mais próximo |
| 9 | `pt_-22.96204,-43.20687` | 1.31 km | 673 m | 1.94x | 3min 8s | 1305.0 | +1.20 km | ❌ Descartado | +1202m em relação ao vizinho mais próximo |
| 10 | `pt_-22.96220,-43.20705` | 1.43 km | 669 m | 2.14x | 3min 26s | 1429.3 | +1.33 km | ❌ Descartado | +1326m em relação ao vizinho mais próximo |

#### Passo #36: De `del_pt_-22.96704,-43.20240` ➔ Para `del_pt_-22.96545,-43.20256`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.96704,-43.20240. Dentre 15 candidatas não visitadas, escolheu pt_-22.96545,-43.20256 com menor distância viária (215m). A 2ª melhor opção (pt_-22.96537,-43.20255) estava a 224m (+9m / +4%).
- **Progresso Acumulado**: 8.11 km · 19min 28s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.96545,-43.20256` | 215 m | 177 m | 1.22x | 31 s | 215.4 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.96537,-43.20255` | 224 m | 186 m | 1.21x | 32 s | 224.3 | +9 m | ❌ Descartado | +9m em relação ao vizinho mais próximo |
| 3 | `pt_-22.96367,-43.20284` | 415 m | 377 m | 1.10x | 60 s | 415.5 | +200 m | ❌ Descartado | +200m em relação ao vizinho mais próximo |
| 4 | `pt_-22.96330,-43.20260` | 453 m | 416 m | 1.09x | 1min 5s | 453.0 | +238 m | ❌ Descartado | +238m em relação ao vizinho mais próximo |
| 5 | `pt_-22.96350,-43.20298` | 766 m | 397 m | 1.93x | 1min 50s | 766.0 | +551 m | ❌ Descartado | +551m em relação ao vizinho mais próximo |
| 6 | `pt_-22.96404,-43.20285` | 827 m | 336 m | 2.46x | 1min 59s | 826.9 | +611 m | ❌ Descartado | +611m em relação ao vizinho mais próximo |
| 7 | `pt_-22.96422,-43.20280` | 847 m | 316 m | 2.68x | 2min 2s | 847.3 | +632 m | ❌ Descartado | +632m em relação ao vizinho mais próximo |
| 8 | `pt_-22.96204,-43.20687` | 1.32 km | 720 m | 1.83x | 3min 10s | 1320.5 | +1.11 km | ❌ Descartado | +1105m em relação ao vizinho mais próximo |
| 9 | `pt_-22.96220,-43.20705` | 1.44 km | 718 m | 2.01x | 3min 28s | 1444.8 | +1.23 km | ❌ Descartado | +1229m em relação ao vizinho mais próximo |
| 10 | `pt_-22.96749,-43.20281` | 1.71 km | 66 m | 25.86x | 4min 6s | 1706.9 | +1.49 km | ❌ Descartado | +1491m em relação ao vizinho mais próximo |

#### Passo #37: De `del_pt_-22.96545,-43.20256` ➔ Para `del_pt_-22.96537,-43.20255`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.96545,-43.20256. Dentre 14 candidatas não visitadas, escolheu pt_-22.96537,-43.20255 com menor distância viária (9m). A 2ª melhor opção (pt_-22.96367,-43.20284) estava a 200m (+191m / +2163%).
- **Progresso Acumulado**: 8.12 km · 19min 29s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.96537,-43.20255` | 9 m | 9 m | 0.98x | 1 s | 8.8 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.96367,-43.20284` | 200 m | 200 m | 1.00x | 29 s | 200.1 | +191 m | ❌ Descartado | +191m em relação ao vizinho mais próximo |
| 3 | `pt_-22.96330,-43.20260` | 238 m | 239 m | 0.99x | 34 s | 237.6 | +229 m | ❌ Descartado | +229m em relação ao vizinho mais próximo |
| 4 | `pt_-22.96350,-43.20298` | 551 m | 220 m | 2.50x | 1min 19s | 550.6 | +542 m | ❌ Descartado | +542m em relação ao vizinho mais próximo |
| 5 | `pt_-22.96404,-43.20285` | 611 m | 159 m | 3.85x | 1min 28s | 611.5 | +603 m | ❌ Descartado | +603m em relação ao vizinho mais próximo |
| 6 | `pt_-22.96422,-43.20280` | 632 m | 139 m | 4.55x | 1min 31s | 631.9 | +623 m | ❌ Descartado | +623m em relação ao vizinho mais próximo |
| 7 | `pt_-22.96204,-43.20687` | 1.11 km | 581 m | 1.90x | 2min 39s | 1105.1 | +1.10 km | ❌ Descartado | +1096m em relação ao vizinho mais próximo |
| 8 | `pt_-22.96220,-43.20705` | 1.23 km | 584 m | 2.11x | 2min 57s | 1229.4 | +1.22 km | ❌ Descartado | +1221m em relação ao vizinho mais próximo |
| 9 | `pt_-22.96749,-43.20281` | 1.49 km | 229 m | 6.51x | 3min 35s | 1491.5 | +1.48 km | ❌ Descartado | +1483m em relação ao vizinho mais próximo |
| 10 | `pt_-22.96280,-43.20733` | 1.58 km | 570 m | 2.77x | 3min 48s | 1580.4 | +1.57 km | ❌ Descartado | +1572m em relação ao vizinho mais próximo |

#### Passo #38: De `del_pt_-22.96537,-43.20255` ➔ Para `del_pt_-22.96367,-43.20284`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.96537,-43.20255. Dentre 13 candidatas não visitadas, escolheu pt_-22.96367,-43.20284 com menor distância viária (191m). A 2ª melhor opção (pt_-22.96330,-43.20260) estava a 229m (+38m / +20%).
- **Progresso Acumulado**: 8.31 km · 19min 57s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.96367,-43.20284` | 191 m | 191 m | 1.00x | 28 s | 191.2 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.96330,-43.20260` | 229 m | 230 m | 0.99x | 33 s | 228.8 | +38 m | ❌ Descartado | +38m em relação ao vizinho mais próximo |
| 3 | `pt_-22.96350,-43.20298` | 542 m | 212 m | 2.56x | 1min 18s | 541.8 | +351 m | ❌ Descartado | +351m em relação ao vizinho mais próximo |
| 4 | `pt_-22.96404,-43.20285` | 603 m | 151 m | 3.99x | 1min 27s | 602.6 | +411 m | ❌ Descartado | +411m em relação ao vizinho mais próximo |
| 5 | `pt_-22.96422,-43.20280` | 623 m | 130 m | 4.79x | 1min 30s | 623.1 | +432 m | ❌ Descartado | +432m em relação ao vizinho mais próximo |
| 6 | `pt_-22.96204,-43.20687` | 1.10 km | 576 m | 1.90x | 2min 38s | 1096.3 | +905 m | ❌ Descartado | +905m em relação ao vizinho mais próximo |
| 7 | `pt_-22.96220,-43.20705` | 1.22 km | 580 m | 2.10x | 2min 56s | 1220.6 | +1.03 km | ❌ Descartado | +1029m em relação ao vizinho mais próximo |
| 8 | `pt_-22.96749,-43.20281` | 1.48 km | 238 m | 6.23x | 3min 33s | 1482.6 | +1.29 km | ❌ Descartado | +1291m em relação ao vizinho mais próximo |
| 9 | `pt_-22.96280,-43.20733` | 1.57 km | 567 m | 2.77x | 3min 46s | 1571.5 | +1.38 km | ❌ Descartado | +1380m em relação ao vizinho mais próximo |
| 10 | `pt_-22.96279,-43.20736` | 1.57 km | 570 m | 2.76x | 3min 47s | 1574.5 | +1.38 km | ❌ Descartado | +1383m em relação ao vizinho mais próximo |

#### Passo #39: De `del_pt_-22.96367,-43.20284` ➔ Para `del_pt_-22.96330,-43.20260`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.96367,-43.20284. Dentre 12 candidatas não visitadas, escolheu pt_-22.96330,-43.20260 com menor distância viária (38m). A 2ª melhor opção (pt_-22.96350,-43.20298) estava a 668m (+631m / +1681%).
- **Progresso Acumulado**: 8.35 km · 20min 2s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.96330,-43.20260` | 38 m | 47 m | 0.80x | 5 s | 37.5 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.96350,-43.20298` | 668 m | 24 m | 27.85x | 1min 36s | 668.4 | +631 m | ❌ Descartado | +631m em relação ao vizinho mais próximo |
| 3 | `pt_-22.96404,-43.20285` | 729 m | 42 m | 17.36x | 1min 45s | 729.2 | +692 m | ❌ Descartado | +692m em relação ao vizinho mais próximo |
| 4 | `pt_-22.96422,-43.20280` | 750 m | 62 m | 12.09x | 1min 48s | 749.7 | +712 m | ❌ Descartado | +712m em relação ao vizinho mais próximo |
| 5 | `pt_-22.96204,-43.20687` | 1.04 km | 451 m | 2.30x | 2min 30s | 1038.6 | +1.00 km | ❌ Descartado | +1001m em relação ao vizinho mais próximo |
| 6 | `pt_-22.96220,-43.20705` | 1.16 km | 461 m | 2.52x | 2min 47s | 1163.0 | +1.13 km | ❌ Descartado | +1125m em relação ao vizinho mais próximo |
| 7 | `pt_-22.96749,-43.20281` | 1.29 km | 425 m | 3.04x | 3min 6s | 1291.4 | +1.25 km | ❌ Descartado | +1254m em relação ao vizinho mais próximo |
| 8 | `pt_-22.96280,-43.20733` | 1.51 km | 471 m | 3.21x | 3min 38s | 1513.9 | +1.48 km | ❌ Descartado | +1476m em relação ao vizinho mais próximo |
| 9 | `pt_-22.96279,-43.20736` | 1.52 km | 474 m | 3.20x | 3min 38s | 1516.9 | +1.48 km | ❌ Descartado | +1479m em relação ao vizinho mais próximo |
| 10 | `pt_-22.96276,-43.20737` | 1.52 km | 476 m | 3.19x | 3min 39s | 1517.7 | +1.48 km | ❌ Descartado | +1480m em relação ao vizinho mais próximo |

#### Passo #40: De `del_pt_-22.96330,-43.20260` ➔ Para `del_pt_-22.96350,-43.20298`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.96330,-43.20260. Dentre 11 candidatas não visitadas, escolheu pt_-22.96350,-43.20298 com menor distância viária (631m). A 2ª melhor opção (pt_-22.96404,-43.20285) estava a 692m (+61m / +10%).
- **Progresso Acumulado**: 8.98 km · 21min 33s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.96350,-43.20298` | 631 m | 45 m | 14.02x | 1min 31s | 630.8 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.96404,-43.20285` | 692 m | 86 m | 8.04x | 1min 40s | 691.7 | +61 m | ❌ Descartado | +61m em relação ao vizinho mais próximo |
| 3 | `pt_-22.96422,-43.20280` | 712 m | 104 m | 6.85x | 1min 43s | 712.1 | +81 m | ❌ Descartado | +81m em relação ao vizinho mais próximo |
| 4 | `pt_-22.96204,-43.20687` | 1.00 km | 459 m | 2.18x | 2min 24s | 1001.1 | +370 m | ❌ Descartado | +370m em relação ao vizinho mais próximo |
| 5 | `pt_-22.96220,-43.20705` | 1.13 km | 472 m | 2.38x | 2min 42s | 1125.4 | +495 m | ❌ Descartado | +495m em relação ao vizinho mais próximo |
| 6 | `pt_-22.96749,-43.20281` | 1.25 km | 466 m | 2.69x | 3min 1s | 1253.9 | +623 m | ❌ Descartado | +623m em relação ao vizinho mais próximo |
| 7 | `pt_-22.96280,-43.20733` | 1.48 km | 488 m | 3.03x | 3min 33s | 1476.3 | +846 m | ❌ Descartado | +846m em relação ao vizinho mais próximo |
| 8 | `pt_-22.96279,-43.20736` | 1.48 km | 491 m | 3.01x | 3min 33s | 1479.4 | +849 m | ❌ Descartado | +849m em relação ao vizinho mais próximo |
| 9 | `pt_-22.96276,-43.20737` | 1.48 km | 493 m | 3.00x | 3min 33s | 1480.2 | +849 m | ❌ Descartado | +849m em relação ao vizinho mais próximo |
| 10 | `pt_-22.98154,-43.20528` | 4.46 km | 2.05 km | 2.18x | 10min 42s | 4461.8 | +3.83 km | ❌ Descartado | +3831m em relação ao vizinho mais próximo |

#### Passo #41: De `del_pt_-22.96350,-43.20298` ➔ Para `del_pt_-22.96404,-43.20285`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.96350,-43.20298. Dentre 10 candidatas não visitadas, escolheu pt_-22.96404,-43.20285 com menor distância viária (61m). A 2ª melhor opção (pt_-22.96422,-43.20280) estava a 81m (+20m / +34%).
- **Progresso Acumulado**: 9.04 km · 21min 42s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.96404,-43.20285` | 61 m | 61 m | 1.00x | 9 s | 60.9 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.96422,-43.20280` | 81 m | 82 m | 0.99x | 12 s | 81.3 | +20 m | ❌ Descartado | +20m em relação ao vizinho mais próximo |
| 3 | `pt_-22.96204,-43.20687` | 884 m | 430 m | 2.06x | 2min 7s | 884.4 | +824 m | ❌ Descartado | +824m em relação ao vizinho mais próximo |
| 4 | `pt_-22.96220,-43.20705` | 1.01 km | 441 m | 2.29x | 2min 25s | 1008.8 | +948 m | ❌ Descartado | +948m em relação ao vizinho mais próximo |
| 5 | `pt_-22.96280,-43.20733` | 1.36 km | 453 m | 3.00x | 3min 16s | 1359.7 | +1.30 km | ❌ Descartado | +1299m em relação ao vizinho mais próximo |
| 6 | `pt_-22.96279,-43.20736` | 1.36 km | 456 m | 2.99x | 3min 16s | 1362.7 | +1.30 km | ❌ Descartado | +1302m em relação ao vizinho mais próximo |
| 7 | `pt_-22.96276,-43.20737` | 1.36 km | 457 m | 2.98x | 3min 16s | 1363.5 | +1.30 km | ❌ Descartado | +1303m em relação ao vizinho mais próximo |
| 8 | `pt_-22.96749,-43.20281` | 1.56 km | 444 m | 3.51x | 3min 45s | 1559.5 | +1.50 km | ❌ Descartado | +1499m em relação ao vizinho mais próximo |
| 9 | `pt_-22.98154,-43.20528` | 4.77 km | 2.02 km | 2.36x | 11min 27s | 4767.5 | +4.71 km | ❌ Descartado | +4707m em relação ao vizinho mais próximo |
| 10 | `pt_-22.98151,-43.20370` | 4.93 km | 2.00 km | 2.46x | 11min 50s | 4928.4 | +4.87 km | ❌ Descartado | +4867m em relação ao vizinho mais próximo |

#### Passo #42: De `del_pt_-22.96404,-43.20285` ➔ Para `del_pt_-22.96422,-43.20280`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.96404,-43.20285. Dentre 9 candidatas não visitadas, escolheu pt_-22.96422,-43.20280 com menor distância viária (20m). A 2ª melhor opção (pt_-22.96204,-43.20687) estava a 824m (+803m / +3932%).
- **Progresso Acumulado**: 9.06 km · 21min 45s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.96422,-43.20280` | 20 m | 21 m | 0.97x | 3 s | 20.4 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.96204,-43.20687` | 824 m | 467 m | 1.76x | 1min 59s | 823.5 | +803 m | ❌ Descartado | +803m em relação ao vizinho mais próximo |
| 3 | `pt_-22.96220,-43.20705` | 948 m | 476 m | 1.99x | 2min 16s | 947.9 | +927 m | ❌ Descartado | +927m em relação ao vizinho mais próximo |
| 4 | `pt_-22.96280,-43.20733` | 1.30 km | 479 m | 2.71x | 3min 7s | 1298.8 | +1.28 km | ❌ Descartado | +1278m em relação ao vizinho mais próximo |
| 5 | `pt_-22.96279,-43.20736` | 1.30 km | 482 m | 2.70x | 3min 7s | 1301.8 | +1.28 km | ❌ Descartado | +1281m em relação ao vizinho mais próximo |
| 6 | `pt_-22.96276,-43.20737` | 1.30 km | 484 m | 2.69x | 3min 8s | 1302.6 | +1.28 km | ❌ Descartado | +1282m em relação ao vizinho mais próximo |
| 7 | `pt_-22.96749,-43.20281` | 1.50 km | 384 m | 3.90x | 3min 36s | 1498.6 | +1.48 km | ❌ Descartado | +1478m em relação ao vizinho mais próximo |
| 8 | `pt_-22.98154,-43.20528` | 4.71 km | 1.96 km | 2.40x | 11min 18s | 4706.6 | +4.69 km | ❌ Descartado | +4686m em relação ao vizinho mais próximo |
| 9 | `pt_-22.98151,-43.20370` | 4.87 km | 1.95 km | 2.50x | 11min 41s | 4867.5 | +4.85 km | ❌ Descartado | +4847m em relação ao vizinho mais próximo |
| 10 | `pt_-22.98008,-43.20106` | 5.18 km | 1.79 km | 2.89x | 12min 25s | 5176.3 | +5.16 km | ❌ Descartado | +5156m em relação ao vizinho mais próximo |

#### Passo #43: De `del_pt_-22.96422,-43.20280` ➔ Para `del_pt_-22.96204,-43.20687`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.96422,-43.20280. Dentre 8 candidatas não visitadas, escolheu pt_-22.96204,-43.20687 com menor distância viária (1030m). A 2ª melhor opção (pt_-22.96220,-43.20705) estava a 1155m (+124m / +12%).
- **Progresso Acumulado**: 10.09 km · 24min 13s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.96204,-43.20687` | 1.03 km | 482 m | 2.14x | 2min 28s | 1030.5 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.96220,-43.20705` | 1.15 km | 490 m | 2.36x | 2min 46s | 1154.8 | +124 m | ❌ Descartado | +124m em relação ao vizinho mais próximo |
| 3 | `pt_-22.96749,-43.20281` | 1.48 km | 364 m | 4.06x | 3min 33s | 1478.2 | +448 m | ❌ Descartado | +448m em relação ao vizinho mais próximo |
| 4 | `pt_-22.96280,-43.20733` | 1.51 km | 490 m | 3.07x | 3min 37s | 1505.7 | +475 m | ❌ Descartado | +475m em relação ao vizinho mais próximo |
| 5 | `pt_-22.96279,-43.20736` | 1.51 km | 493 m | 3.06x | 3min 37s | 1508.8 | +478 m | ❌ Descartado | +478m em relação ao vizinho mais próximo |
| 6 | `pt_-22.96276,-43.20737` | 1.51 km | 496 m | 3.04x | 3min 37s | 1509.6 | +479 m | ❌ Descartado | +479m em relação ao vizinho mais próximo |
| 7 | `pt_-22.98154,-43.20528` | 4.69 km | 1.94 km | 2.41x | 11min 15s | 4686.1 | +3.66 km | ❌ Descartado | +3656m em relação ao vizinho mais próximo |
| 8 | `pt_-22.98151,-43.20370` | 4.85 km | 1.93 km | 2.52x | 11min 38s | 4847.1 | +3.82 km | ❌ Descartado | +3817m em relação ao vizinho mais próximo |
| 9 | `pt_-22.98008,-43.20106` | 5.16 km | 1.77 km | 2.91x | 12min 22s | 5155.8 | +4.13 km | ❌ Descartado | +4125m em relação ao vizinho mais próximo |

#### Passo #44: De `del_pt_-22.96204,-43.20687` ➔ Para `del_pt_-22.96220,-43.20705`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.96204,-43.20687. Dentre 7 candidatas não visitadas, escolheu pt_-22.96220,-43.20705 com menor distância viária (124m). A 2ª melhor opção (pt_-22.96280,-43.20733) estava a 475m (+351m / +282%).
- **Progresso Acumulado**: 10.21 km · 24min 31s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.96220,-43.20705` | 124 m | 26 m | 4.78x | 18 s | 124.3 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.96280,-43.20733` | 475 m | 96 m | 4.95x | 1min 8s | 475.3 | +351 m | ❌ Descartado | +351m em relação ao vizinho mais próximo |
| 3 | `pt_-22.96279,-43.20736` | 478 m | 97 m | 4.93x | 1min 9s | 478.3 | +354 m | ❌ Descartado | +354m em relação ao vizinho mais próximo |
| 4 | `pt_-22.96276,-43.20737` | 479 m | 95 m | 5.04x | 1min 9s | 479.1 | +355 m | ❌ Descartado | +355m em relação ao vizinho mais próximo |
| 5 | `pt_-22.96749,-43.20281` | 1.55 km | 735 m | 2.11x | 3min 44s | 1552.8 | +1.43 km | ❌ Descartado | +1428m em relação ao vizinho mais próximo |
| 6 | `pt_-22.98154,-43.20528` | 4.76 km | 2.17 km | 2.19x | 11min 26s | 4760.7 | +4.64 km | ❌ Descartado | +4636m em relação ao vizinho mais próximo |
| 7 | `pt_-22.98151,-43.20370` | 4.92 km | 2.19 km | 2.25x | 11min 49s | 4921.6 | +4.80 km | ❌ Descartado | +4797m em relação ao vizinho mais próximo |
| 8 | `pt_-22.98008,-43.20106` | 5.23 km | 2.09 km | 2.50x | 12min 33s | 5230.4 | +5.11 km | ❌ Descartado | +5106m em relação ao vizinho mais próximo |

#### Passo #45: De `del_pt_-22.96220,-43.20705` ➔ Para `del_pt_-22.96280,-43.20733`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.96220,-43.20705. Dentre 6 candidatas não visitadas, escolheu pt_-22.96280,-43.20733 com menor distância viária (351m). A 2ª melhor opção (pt_-22.96279,-43.20736) estava a 354m (+3m / +1%).
- **Progresso Acumulado**: 10.56 km · 25min 21s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.96280,-43.20733` | 351 m | 72 m | 4.87x | 51 s | 350.9 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.96279,-43.20736` | 354 m | 73 m | 4.85x | 51 s | 354.0 | +3 m | ❌ Descartado | +3m em relação ao vizinho mais próximo |
| 3 | `pt_-22.96276,-43.20737` | 355 m | 70 m | 5.07x | 51 s | 354.7 | +4 m | ❌ Descartado | +4m em relação ao vizinho mais próximo |
| 4 | `pt_-22.96749,-43.20281` | 1.43 km | 731 m | 1.95x | 3min 26s | 1428.4 | +1.08 km | ❌ Descartado | +1078m em relação ao vizinho mais próximo |
| 5 | `pt_-22.98154,-43.20528` | 4.64 km | 2.16 km | 2.15x | 11min 8s | 4636.4 | +4.29 km | ❌ Descartado | +4285m em relação ao vizinho mais próximo |
| 6 | `pt_-22.98151,-43.20370` | 4.80 km | 2.17 km | 2.21x | 11min 31s | 4797.3 | +4.45 km | ❌ Descartado | +4446m em relação ao vizinho mais próximo |
| 7 | `pt_-22.98008,-43.20106` | 5.11 km | 2.08 km | 2.45x | 12min 15s | 5106.1 | +4.76 km | ❌ Descartado | +4755m em relação ao vizinho mais próximo |

#### Passo #46: De `del_pt_-22.96280,-43.20733` ➔ Para `del_pt_-22.96279,-43.20736`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.96280,-43.20733. Dentre 5 candidatas não visitadas, escolheu pt_-22.96279,-43.20736 com menor distância viária (3m). A 2ª melhor opção (pt_-22.96276,-43.20737) estava a 4m (+1m / +26%).
- **Progresso Acumulado**: 10.57 km · 25min 22s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.96279,-43.20736` | 3 m | 3 m | 1.01x | 0 s | 3.0 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.96276,-43.20737` | 4 m | 6 m | 0.64x | 1 s | 3.8 | +1 m | ❌ Descartado | +1m em relação ao vizinho mais próximo |
| 3 | `pt_-22.96749,-43.20281` | 1.21 km | 698 m | 1.74x | 2min 55s | 1213.1 | +1.21 km | ❌ Descartado | +1210m em relação ao vizinho mais próximo |
| 4 | `pt_-22.98154,-43.20528` | 4.42 km | 2.10 km | 2.11x | 10min 37s | 4421.0 | +4.42 km | ❌ Descartado | +4418m em relação ao vizinho mais próximo |
| 5 | `pt_-22.98151,-43.20370` | 4.58 km | 2.11 km | 2.17x | 10min 60s | 4581.9 | +4.58 km | ❌ Descartado | +4579m em relação ao vizinho mais próximo |
| 6 | `pt_-22.98008,-43.20106` | 4.89 km | 2.03 km | 2.41x | 11min 44s | 4890.7 | +4.89 km | ❌ Descartado | +4888m em relação ao vizinho mais próximo |

#### Passo #47: De `del_pt_-22.96279,-43.20736` ➔ Para `del_pt_-22.96276,-43.20737`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.96279,-43.20736. Dentre 4 candidatas não visitadas, escolheu pt_-22.96276,-43.20737 com menor distância viária (1m). A 2ª melhor opção (pt_-22.96749,-43.20281) estava a 1210m (+1209m / +153773%).
- **Progresso Acumulado**: 10.57 km · 25min 22s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.96276,-43.20737` | 1 m | 4 m | 0.20x | 0 s | 0.8 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.96749,-43.20281` | 1.21 km | 701 m | 1.73x | 2min 54s | 1210.1 | +1.21 km | ❌ Descartado | +1209m em relação ao vizinho mais próximo |
| 3 | `pt_-22.98154,-43.20528` | 4.42 km | 2.10 km | 2.11x | 10min 36s | 4418.0 | +4.42 km | ❌ Descartado | +4417m em relação ao vizinho mais próximo |
| 4 | `pt_-22.98151,-43.20370` | 4.58 km | 2.12 km | 2.16x | 10min 59s | 4578.9 | +4.58 km | ❌ Descartado | +4578m em relação ao vizinho mais próximo |
| 5 | `pt_-22.98008,-43.20106` | 4.89 km | 2.03 km | 2.41x | 11min 44s | 4887.7 | +4.89 km | ❌ Descartado | +4887m em relação ao vizinho mais próximo |

#### Passo #48: De `del_pt_-22.96276,-43.20737` ➔ Para `del_pt_-22.96749,-43.20281`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.96276,-43.20737. Dentre 3 candidatas não visitadas, escolheu pt_-22.96749,-43.20281 com menor distância viária (1209m). A 2ª melhor opção (pt_-22.98154,-43.20528) estava a 4417m (+3208m / +265%).
- **Progresso Acumulado**: 11.78 km · 28min 16s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.96749,-43.20281` | 1.21 km | 704 m | 1.72x | 2min 54s | 1209.3 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.98154,-43.20528` | 4.42 km | 2.10 km | 2.10x | 10min 36s | 4417.2 | +3.21 km | ❌ Descartado | +3208m em relação ao vizinho mais próximo |
| 3 | `pt_-22.98151,-43.20370` | 4.58 km | 2.12 km | 2.16x | 10min 59s | 4578.1 | +3.37 km | ❌ Descartado | +3369m em relação ao vizinho mais próximo |
| 4 | `pt_-22.98008,-43.20106` | 4.89 km | 2.03 km | 2.40x | 11min 44s | 4886.9 | +3.68 km | ❌ Descartado | +3678m em relação ao vizinho mais próximo |

#### Passo #49: De `del_pt_-22.96749,-43.20281` ➔ Para `del_pt_-22.98154,-43.20528`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.96749,-43.20281. Dentre 2 candidatas não visitadas, escolheu pt_-22.98154,-43.20528 com menor distância viária (4986m). A 2ª melhor opção (pt_-22.98151,-43.20370) estava a 5147m (+161m / +3%).
- **Progresso Acumulado**: 16.76 km · 40min 14s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.98154,-43.20528` | 4.99 km | 1.58 km | 3.15x | 11min 58s | 4986.2 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.98151,-43.20370` | 5.15 km | 1.56 km | 3.30x | 12min 21s | 5147.1 | +161 m | ❌ Descartado | +161m em relação ao vizinho mais próximo |
| 3 | `pt_-22.98008,-43.20106` | 5.46 km | 1.41 km | 3.87x | 13min 6s | 5455.9 | +470 m | ❌ Descartado | +470m em relação ao vizinho mais próximo |

#### Passo #50: De `del_pt_-22.98154,-43.20528` ➔ Para `del_pt_-22.98151,-43.20370`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.98154,-43.20528. Dentre 1 candidatas não visitadas, escolheu pt_-22.98151,-43.20370 com menor distância viária (161m). A 2ª melhor opção (pt_-22.98008,-43.20106) estava a 588m (+427m / +265%).
- **Progresso Acumulado**: 16.92 km · 40min 37s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.98151,-43.20370` | 161 m | 161 m | 1.00x | 23 s | 160.9 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |
| 2 | `pt_-22.98008,-43.20106` | 588 m | 461 m | 1.27x | 1min 25s | 587.5 | +427 m | ❌ Descartado | +427m em relação ao vizinho mais próximo |

#### Passo #51: De `del_pt_-22.98151,-43.20370` ➔ Para `del_pt_-22.98008,-43.20106`
- **Justificativa Algorítmica**: Partindo de Parada pt_-22.98151,-43.20370. pt_-22.98008,-43.20106 foi a única opção viável avaliada (427m).
- **Progresso Acumulado**: 17.35 km · 41min 39s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pt_-22.98008,-43.20106` | 427 m | 314 m | 1.36x | 1min 1s | 426.6 | - | ⭐ **ESCOLHIDO** | Menor distância viária a partir do ponto atual |

#### Passo #52: De `del_pt_-22.98008,-43.20106` ➔ Para `start-external`
- **Justificativa Algorítmica**: Passo Final: Retorno de Parada pt_-22.98008,-43.20106 ➔ Ponto de Partida do Veículo 🚗 (1.02 km).
- **Progresso Acumulado**: 18.37 km · 44min 6s

| Rank | Candidato / Destino | Dist. Viária | Linha Reta | Desvio Urbano | Tempo Est. | Custo | Delta | Veredito | Motivo / Raciocínio |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Veículo / Base 🚗` | 1.02 km | 589 m | 1.74x | 2min 27s | 1022.4 | - | ⭐ **ESCOLHIDO** | Retorno ao ponto de partida do veículo (circuito fechado) |


## 6. Relação de Trechos Viários e Vias Percorridas

| Trecho # | De | Para | Distância | Tempo | Vértices Polilinha | Status Viário | Vias Percorridas |
|---|---|---|---|---|---|---|---|
| 1 | `Ponto de Partida 🚗` | `del_pt_-22.98078,-43.20625` | 341 m | 49 s | 21 | Conectado | Avenida Epitácio Pessoa ➔ trunk_link ➔ Praça Professor José Acioli ➔ service |
| 2 | `del_pt_-22.98078,-43.20625` | `del_pt_-22.98100,-43.20559` | 375 m | 54 s | 26 | Conectado | service ➔ Avenida Epitácio Pessoa ➔ trunk_link ➔ Rua Maria Quitéria ➔ Rua Alberto de Campos |
| 3 | `del_pt_-22.98100,-43.20559` | `del_pt_-22.98107,-43.20337` | 227 m | 33 s | 8 | Conectado | Rua Alberto de Campos |
| 4 | `del_pt_-22.98107,-43.20337` | `del_pt_-22.98096,-43.20303` | 34 m | 5 s | 4 | Conectado | Rua Alberto de Campos |
| 5 | `del_pt_-22.98096,-43.20303` | `del_pt_-22.98063,-43.20333` | 199 m | 29 s | 7 | Conectado | Rua Alberto de Campos ➔ Rua Vinícius de Moraes ➔ Rua Almirante Saddock de Sá |
| 6 | `del_pt_-22.98063,-43.20333` | `del_pt_-22.98132,-43.20103` | 479 m | 1min 9s | 12 | Conectado | Rua Almirante Saddock de Sá ➔ residential ➔ Rua Alberto de Campos |
| 7 | `del_pt_-22.98132,-43.20103` | `del_pt_-22.98127,-43.20035` | 69 m | 10 s | 7 | Conectado | Rua Alberto de Campos |
| 8 | `del_pt_-22.98127,-43.20035` | `del_pt_-22.98112,-43.19951` | 85 m | 12 s | 4 | Conectado | Rua Alberto de Campos |
| 9 | `del_pt_-22.98112,-43.19951` | `del_pt_-22.98115,-43.19935` | 17 m | 2 s | 4 | Conectado | Rua Alberto de Campos |
| 10 | `del_pt_-22.98115,-43.19935` | `del_pt_-22.98093,-43.19933` | 1 m | 0 s | 4 | Conectado | Rua Alberto de Campos |
| 11 | `del_pt_-22.98093,-43.19933` | `del_pt_-22.98126,-43.19928` | 6 m | 1 s | 4 | Conectado | Rua Alberto de Campos |
| 12 | `del_pt_-22.98126,-43.19928` | `del_pt_-22.98103,-43.19919` | 7 m | 1 s | 5 | Conectado | Rua Alberto de Campos |
| 13 | `del_pt_-22.98103,-43.19919` | `del_pt_-22.98193,-43.19936` | 81 m | 12 s | 14 | Conectado | Rua Alberto de Campos ➔ residential |
| 14 | `del_pt_-22.98193,-43.19936` | `del_pt_-22.98034,-43.20222` | 747 m | 1min 48s | 20 | Conectado | residential ➔ Rua Nascimento Silva ➔ Rua Vinícius de Moraes ➔ Rua Alberto de Campos ➔ Rua Gorceix ➔ Rua Almirante Saddock de Sá |
| 15 | `del_pt_-22.98034,-43.20222` | `del_pt_-22.97931,-43.20113` | 284 m | 41 s | 9 | Conectado | Rua Almirante Saddock de Sá ➔ Rua Vinícius de Moraes ➔ Avenida Epitácio Pessoa |
| 16 | `del_pt_-22.97931,-43.20113` | `del_pt_-22.97928,-43.20085` | 28 m | 4 s | 6 | Conectado | Avenida Epitácio Pessoa |
| 17 | `del_pt_-22.97928,-43.20085` | `del_pt_-22.97890,-43.19950` | 143 m | 21 s | 7 | Conectado | Avenida Epitácio Pessoa |
| 18 | `del_pt_-22.97890,-43.19950` | `del_pt_-22.97834,-43.19866` | 101 m | 15 s | 10 | Conectado | Avenida Epitácio Pessoa ➔ service |
| 19 | `del_pt_-22.97834,-43.19866` | `del_pt_-22.97750,-43.19710` | 240 m | 35 s | 21 | Conectado | service ➔ Avenida Epitácio Pessoa ➔ Rua Professor Gastão Bahiana |
| 20 | `del_pt_-22.97750,-43.19710` | `del_pt_-22.97730,-43.19700` | 9 m | 1 s | 4 | Conectado | Rua Professor Gastão Bahiana |
| 21 | `del_pt_-22.97730,-43.19700` | `del_pt_-22.97511,-43.19847` | 1.55 km | 3min 44s | 82 | Conectado | Rua Professor Gastão Bahiana ➔ Avenida Epitácio Pessoa ➔ trunk_link ➔ Avenida Henrique Dodsworth ➔ Praça Eugênio Jardim ➔ residential ➔ service |
| 22 | `del_pt_-22.97511,-43.19847` | `del_pt_-22.97452,-43.19929` | 160 m | 23 s | 15 | Conectado | service ➔ residential ➔ Avenida Epitácio Pessoa |
| 23 | `del_pt_-22.97452,-43.19929` | `del_pt_-22.97355,-43.20157` | 273 m | 39 s | 20 | Conectado | residential ➔ Avenida Epitácio Pessoa |
| 24 | `del_pt_-22.97355,-43.20157` | `del_pt_-22.97265,-43.20391` | 287 m | 41 s | 18 | Conectado | Avenida Epitácio Pessoa |
| 25 | `del_pt_-22.97265,-43.20391` | `del_pt_-22.97300,-43.20444` | 66 m | 9 s | 4 | Conectado | Avenida Epitácio Pessoa |
| 26 | `del_pt_-22.97300,-43.20444` | `del_pt_-22.97330,-43.20560` | 120 m | 17 s | 5 | Conectado | Avenida Epitácio Pessoa |
| 27 | `del_pt_-22.97330,-43.20560` | `del_pt_-22.97420,-43.20680` | 156 m | 22 s | 6 | Conectado | Avenida Epitácio Pessoa |
| 28 | `del_pt_-22.97420,-43.20680` | `del_pt_-22.97210,-43.20740` | 347 m | 50 s | 24 | Conectado | Avenida Epitácio Pessoa ➔ Rua Tabatingüera |
| 29 | `del_pt_-22.97210,-43.20740` | `del_pt_-22.97150,-43.20710` | 73 m | 10 s | 6 | Conectado | Rua Tabatingüera |
| 30 | `del_pt_-22.97150,-43.20710` | `del_pt_-22.97008,-43.20607` | 746 m | 1min 47s | 25 | Conectado | Rua Tabatingüera ➔ Avenida Epitácio Pessoa |
| 31 | `del_pt_-22.97008,-43.20607` | `del_pt_-22.96985,-43.20574` | 41 m | 6 s | 4 | Conectado | Avenida Epitácio Pessoa |
| 32 | `del_pt_-22.96985,-43.20574` | `del_pt_-22.96942,-43.20512` | 91 m | 13 s | 8 | Conectado | Avenida Epitácio Pessoa ➔ Rua Ministro Armando de Alencar |
| 33 | `del_pt_-22.96942,-43.20512` | `del_pt_-22.96897,-43.20484` | 105 m | 15 s | 9 | Conectado | Rua Ministro Armando de Alencar ➔ Avenida Epitácio Pessoa ➔ service |
| 34 | `del_pt_-22.96897,-43.20484` | `del_pt_-22.96702,-43.20313` | 298 m | 43 s | 24 | Conectado | service ➔ Avenida Epitácio Pessoa ➔ Rua Fonte da Saudade |
| 35 | `del_pt_-22.96702,-43.20313` | `del_pt_-22.96704,-43.20240` | 103 m | 15 s | 8 | Conectado | Rua Fonte da Saudade ➔ Rua Almeida Godinho |
| 36 | `del_pt_-22.96704,-43.20240` | `del_pt_-22.96545,-43.20256` | 215 m | 31 s | 15 | Conectado | Rua Almeida Godinho ➔ Rua Fonte da Saudade |
| 37 | `del_pt_-22.96545,-43.20256` | `del_pt_-22.96537,-43.20255` | 9 m | 1 s | 4 | Conectado | Rua Fonte da Saudade |
| 38 | `del_pt_-22.96537,-43.20255` | `del_pt_-22.96367,-43.20284` | 191 m | 28 s | 9 | Conectado | Rua Fonte da Saudade |
| 39 | `del_pt_-22.96367,-43.20284` | `del_pt_-22.96330,-43.20260` | 38 m | 5 s | 4 | Conectado | Rua Fonte da Saudade |
| 40 | `del_pt_-22.96330,-43.20260` | `del_pt_-22.96350,-43.20298` | 631 m | 1min 31s | 55 | Conectado | Rua Fonte da Saudade ➔ tertiary_link |
| 41 | `del_pt_-22.96350,-43.20298` | `del_pt_-22.96404,-43.20285` | 61 m | 9 s | 4 | Conectado | Rua Fonte da Saudade |
| 42 | `del_pt_-22.96404,-43.20285` | `del_pt_-22.96422,-43.20280` | 20 m | 3 s | 5 | Conectado | Rua Fonte da Saudade |
| 43 | `del_pt_-22.96422,-43.20280` | `del_pt_-22.96204,-43.20687` | 1.03 km | 2min 28s | 38 | Conectado | Rua Fonte da Saudade ➔ Rua Vitor Maurtua ➔ Avenida Epitácio Pessoa ➔ Rua Frei Veloso ➔ Rua Francisco Veloso ➔ Rua Professor Abelardo Lôbo ➔ Avenida Alexandre Ferreira |
| 44 | `del_pt_-22.96204,-43.20687` | `del_pt_-22.96220,-43.20705` | 124 m | 18 s | 11 | Conectado | Avenida Alexandre Ferreira ➔ tertiary_link |
| 45 | `del_pt_-22.96220,-43.20705` | `del_pt_-22.96280,-43.20733` | 351 m | 51 s | 13 | Conectado | Avenida Alexandre Ferreira ➔ Rua Professor Abelardo Lôbo ➔ Avenida Borges de Medeiros |
| 46 | `del_pt_-22.96280,-43.20733` | `del_pt_-22.96279,-43.20736` | 3 m | 0 s | 4 | Conectado | Avenida Borges de Medeiros |
| 47 | `del_pt_-22.96279,-43.20736` | `del_pt_-22.96276,-43.20737` | 1 m | 0 s | 4 | Conectado | Avenida Borges de Medeiros |
| 48 | `del_pt_-22.96276,-43.20737` | `del_pt_-22.96749,-43.20281` | 1.21 km | 2min 54s | 63 | Conectado | Avenida Borges de Medeiros ➔ trunk_link ➔ Rua Frei Solano ➔ Avenida Epitácio Pessoa ➔ tertiary_link ➔ Rua Fonte da Saudade ➔ residential |
| 49 | `del_pt_-22.96749,-43.20281` | `del_pt_-22.98154,-43.20528` | 4.99 km | 11min 58s | 212 | Conectado | residential ➔ Rua Fonte da Saudade ➔ tertiary_link ➔ Rua Dinah Silveira de Queiróz ➔ Praça Santa Margarida Maria ➔ Rua Frei Solano ➔ Avenida Epitácio Pessoa ➔ Rua Maria Quitéria ➔ Rua Barão de Jaguaripe |
| 50 | `del_pt_-22.98154,-43.20528` | `del_pt_-22.98151,-43.20370` | 161 m | 23 s | 7 | Conectado | Rua Barão de Jaguaripe |
| 51 | `del_pt_-22.98151,-43.20370` | `del_pt_-22.98008,-43.20106` | 427 m | 1min 1s | 12 | Conectado | Rua Barão de Jaguaripe ➔ Rua Vinícius de Moraes ➔ Rua Alberto de Campos ➔ Rua Gorceix ➔ Rua Almirante Saddock de Sá |
| 52 | `del_pt_-22.98008,-43.20106` | `Retorno à Base 🏁` | 1.02 km | 2min 27s | 23 | Conectado | Rua Almirante Saddock de Sá ➔ Rua Joana Angélica ➔ Avenida Epitácio Pessoa ➔ trunk_link |

---
*Dossiê gerado automaticamente pelo Routing Lab (eu-roteirizo) em 2026-09-22T12:44:48.291Z para suporte analítico de IAs.*