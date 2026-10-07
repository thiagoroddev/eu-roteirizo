# Análise Técnica · Fatores de Diferença entre Motores (Local vs Valhalla) e Configurações Avançadas

> **Data de Registro:** 01/10/2026  
> **Origem:** Investigação solicitada após os benchmarks da `TASK-RF-084` (I1a) com o romaneio real de Ipanema (65 entregas, 85 pacotes).  
> **Finalidade:** Subsidiar a especificação e execução da próxima fatia (`TASK-RF-083` / I1b — Configuração avançada de parâmetros do Valhalla, UI com ícones explicativos, cards e dossiês).

---

## 1. Veredito Técnico: Normalidade vs. Bug

As divergências observadas entre o **Motor Local (A\*)** e o **Motor Valhalla (Local)** são **100% normais e decorrentes de modelagens físicas distintas**; não constituem bug algorítmico nem de integração.

Em cenários reais densos com receitas agrupadas (`groupingMode: "auto"`), como o romaneio de Ipanema:
* `nearest-neighbor-grouped-v1`: Local = `15.477s` vs Valhalla = `15.478s` (diferença de apenas **1 segundo**).
* `two-opt-grouped-v1`: Local = `15.477s` vs Valhalla = `15.478s` (**1 segundo**).
* `spike-grouped-lab-v1`: Local = `15.206s` vs Valhalla = `15.206s` (**idêntico**).
* `relocate-grouped-v1`: Local = `15.206s` vs Valhalla = `15.206s` (**idêntico**).

Essa quase-paridade ocorre porque a operação urbana de última milha é fortemente dominada pelo **tempo de atendimento e estacionamento**:
* Tempo de serviço (`serviceSeconds`): 65 entregas $\times$ 120s + 20 pacotes extras $\times$ 30s = **8.400 segundos**.
* Overhead de estacionamento (`stopOverheadSeconds`): 65 paradas $\times$ 60s = **3.900 segundos**.
* Total estático: **12.300 segundos** (~3h 25min) invariantes em qualquer motor.
* Apenas os ~2.906 segundos restantes correspondem a deslocamento físico de carro e caminhada, convergindo em bairros planos de malha viária em grade regular.

Em métricas brutas isoladas (distância em metros e durações puras de trechos desvinculados de atendimento), os motores divergem pelas razões estruturais abaixo.

---

## 2. Fatores Geradores das Diferenças

| Fator / Variável | Motor Local (A\* em TypeScript) | Motor Valhalla (Local C++) | Efeito Observado |
|---|---|---|---|
| **Modelo de Velocidade do Veículo** | **Plano e constante:** divide qualquer distância viária pela velocidade média da bancada (`vehicleSpeedKmH = 25 km/h` $\rightarrow 6{,}94\text{ m/s}$). $t = d / v$. Não varia por via. | **Dinâmico por classe viária:** lê as velocidades reais ou inferidas do OSM (`highway=residential`, `tertiary`, `primary`, `maxspeed`), além de perfis de aceleração/frenagem. | O Valhalla é mais rápido em avenidas principais e mais lento em ruas residenciais estreitas ou manobras. |
| **Penalidade de Curvas e Retornos** | **Custo zero em tempo:** virar à esquerda, fazer retorno ou seguir reto custa o mesmo tempo por metro percorrido. | **Penalizado:** aplica custo de conversão (`turn_penalty`) e penalidade de manobra (`maneuver_penalty`, padrão ~5s). | O Valhalla prioriza manter trajetórias contínuas e evita retornos em U desnecessários. |
| **Semáforos e Cruzamentos** | **Inexistente:** nós com `highway=traffic_signals` não adicionam tempo à perna no A\*. | **Penalizado:** aplica atraso por cruzamento semaforizado (`traffic_signal_penalty`, padrão ~5s por semáforo). | Pernas que cruzam muitas vias sinalizadas têm duração superior no Valhalla. |
| **Roteamento de Pedestres** | Grafo simplificado derivado da via de carros + aproximação reta (Haversine) até o pino. | Roteiriza sobre calçadas reais mapeadas, faixas de pedestre, praças e vielas, com penalidade de travessia (`crossing_penalty`) e degraus (`step_penalty`). | Trechos a pé no Valhalla refletem a caminhabilidade real da infraestrutura urbana. |
| **Topologia da Malha Viária** | Grafo extraído via Overpass com 1.719 nós (BBox local). Trechos inacessíveis usam fallback geométrico ($1{,}35\times$). | Ladrilhos C++ compilados (`valhalla_build_tiles`) cobrindo toda a Região Metropolitana do Rio de Janeiro, com regras estritas de mão única e conversão. | Pequenas divergências de metros por conta da precisão milimétrica de projeção viária (*map matching*). |

---

## 3. Catálogo de Opções de Configuração do Valhalla (`costing_options`)

O Valhalla aceita parâmetros finos via objeto `costing_options` nos endpoints `/sources_to_targets` e `/route`:

### 3.1 Perfil Veicular (`costing: "auto"`)
* `top_speed` (número, km/h): Teto máximo de velocidade imposto ao veículo (útil para entregadores urbanos limitados a 30 km/h ou 40 km/h).
* `maneuver_penalty` (segundos, padrão 5.0): Tempo extra adicionado a cada conversão ou manobra.
* `traffic_signal_penalty` (segundos, padrão 5.0): Tempo médio de espera estimado ao cruzar um nó com semáforo.
* `use_highways` (fator 0.0 a 1.0, padrão 1.0): Nível de preferência por vias expressas/rodovias (0.0 evita totalmente).
* `use_tolls` (fator 0.0 a 1.0, padrão 1.0): Nível de preferência por vias com pedágio.
* `service_penalty` (segundos, padrão 15.0): Penalidade para entrar em vias de serviço, garagens ou acessos locais.
* `service_factor` (fator 0.0 a 1.0, padrão 1.0): Multiplicador de custo de vias de serviço.
* `shortest` (booleano, padrão false): Quando `true`, minimiza estritamente a distância (metros) em vez do tempo (segundos).

### 3.2 Perfil Pedestre (`costing: "pedestrian"`)
* `walking_speed` (número, km/h, padrão 5.1): Velocidade de caminhada a pé do entregador *(já integrado dinamicamente na TASK-RF-084)*.
* `walkway_factor` (fator, padrão 1.0): Preferência por vias exclusivas para pedestres.
* `sidewalk_factor` (fator, padrão 1.0): Preferência por calçadas mapeadas em relação ao leito carroçável.
* `step_penalty` (segundos, padrão 30.0): Penalidade de esforço/tempo ao subir escadas.
* `crossing_penalty` (segundos, padrão 10.0): Penalidade de espera para atravessar vias com tráfego.
* `use_hills` (fator 0.0 a 1.0, padrão 0.5): Penalidade por aclives acentuados (relevo topográfico).
* `shortest` (booleano, padrão false): Quando `true`, busca o percurso a pé de menor metragem.

---

## 4. Situação Atual na TASK-RF-084 vs. O que Falta

* **Já implementado na TASK-RF-084:**
  * Chamada rápida de matriz $N \times N$ veicular e pedestre com cache síncrono $O(1)$.
  * Integração da `walking_speed` com a velocidade da bancada (`assumptions.walkingSpeedMps * 3.6`).
  * Enriquecimento multi-stop `/route` gerando geometrias reais curvas e nomes de vias.
  * Identificação do motor nos cards de comparação e no Dossiê Analítico.
* **Ainda fixo / Pendente de interface (escopo da TASK-RF-083):**
  * `top_speed` do carro, `traffic_signal_penalty` e `maneuver_penalty` estão nos valores nativos do Valhalla.
  * Não há controles de interface (UI) dedicados para ajustar as `costing_options` avançadas.
  * Os cards de comparação e o Dossiê Analítico precisam exibir o detalhamento de todos os parâmetros avançados ativos na simulação.
