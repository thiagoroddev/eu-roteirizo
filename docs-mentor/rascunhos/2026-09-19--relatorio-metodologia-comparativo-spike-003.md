# Relatório Técnico: Metodologia, Comparativo Empírico e Aprendizados da TASK-SPIKE-003

> **Data:** 19/09/2026  
> **Status:** Conclusivo  
> **Contexto:** TASK-SPIKE-003 (`RF-34` / Otimização de Roteirização Automática)  
> **Casos Analisados:** Roteiro 1 (Lagoa / `JQJE` — 65 pacotes, 51 endereços) e Roteiro 2 (Lagoa / `HWGA` — 77 pacotes, 59 endereços)  
> **Local de Execução da Spike:** `__utilidades-back-office__/auto-roteirizacao/`  

---

## 1. Origem e Motivação

O objetivo da **TASK-SPIKE-003** foi confrontar as hipóteses do motor de auto-roteirização em desenvolvimento contra referências reais montadas por entregadores humanos experientes (`Minha rota.json`). 

Nas versões anteriores de teste, a auto-roteirização gerava trajetos com zigue-zagues ou paradas desalinhadas, deixando dúvidas sobre:
1. Se a qualidade inferior decorria da escolha ruim do ponto de partida da rota.
2. Se o algoritmo deveria começar pré-agrupando endereços próximos no espaço ou tentar agrupar dinamicamente durante a navegação viária.
3. Se a liberdade de posicionamento da âncora veicular (o ponto onde o veículo estaciona na via) fazia diferença real na rodagem.

Para isolar essas variáveis sem interferência de heurísticas apressadas, desenhou-se um experimento determinístico em ambiente isolado de laboratório (*back-office*).

---

## 2. Metodologia: Como se Chegou às Versões Vencedoras do Teste

Para garantir que nenhuma versão perdesse simplesmente por "azar" na escolha do primeiro endereço visitado, adotou-se o método de **enumeração exaustiva de inícios (*multi-start* determinístico)**.

```mermaid
flowchart TD
    A["Corpus Bruto (Casos 1 e 2)"] --> B["Identificação de N Endereços Únicos"]
    B --> C["Loop Determinístico: Forçar cada endereço i (1..N) como Início"]
    C --> D["Estratégia 1: seeded-revisable (Com Agrupamento Inicial)"]
    C --> E["Estratégia 2: unseeded-revisable (Sem Agrupamento Inicial)"]
    C --> F["Estratégia 3: individual (Sem Agrupamento)"]
    D --> G["Cálculo A* na Malha Real OSM"]
    E --> G
    F --> G
    G --> H["Filtro de Integridade: sem órfãos, 100% entregas, início na parada 1"]
    H --> I["Seleção do Vencedor da Estratégia: Menor vehicleDistance"]
    I --> J["Exportação dos 3 JSONs Vencedores para Validação no App"]
```

### A. O Processo de Enumeração Exaustiva
- **Roteiro 1 (51 endereços)**: o motor forçou deterministicamente cada um dos **51 endereços** normalizados como o ponto de partida da rota.
- **Roteiro 2 (59 endereços)**: o motor forçou deterministicamente cada um dos **59 endereços** normalizados como ponto de partida.

### B. As Três Estratégias de Exploração Avaliadas
Para cada ponto inicial fixado, foram avaliadas três estratégias algorítmicas com configurações idênticas de raio de busca de 60 m e teto de caminhada de 120 m (`r60/c120`):
1. **`seeded-revisable` (Com Agrupamento Inicial)**:
   - Inicia com o pré-agrupamento espacial baseado na proximidade dos pinos (densidade de calçada) e em seguida busca a melhor sequência veicular conectando os grupos, permitindo fusões ou revisões de paradas.
2. **`unseeded-revisable` (Sem Agrupamento Inicial)**:
   - Inicia com cada endereço em uma parada individual e tenta fundir paradas vizinhas durante a busca viária, limitado a um orçamento de 24 partições.
3. **`individual` (Sem Agrupamento)**:
   - Modelo puro de caixeiro-viajante (TSP) ponto a ponto: proíbe expressamente qualquer agrupamento a pé. Cada endereço vira obrigatoriamente uma parada de veículo separada.

### C. Volume Computacional
- **Roteiro 1**: $51 \text{ inícios} \times 3 \text{ estratégias} = \mathbf{153\text{ rotas completas calculadas}}$ (tempo de execução: 132,1 s em CPU desktop).
- **Roteiro 2**: $59 \text{ inícios} \times 3 \text{ estratégias} = \mathbf{177\text{ rotas completas calculadas}}$ (tempo de execução: 230,5 s em CPU desktop).
- **Total**: **330 trajetos viários completos** gerados com roteamento A* e penalidades de conversão sobre a malha OpenStreetMap real.

### D. Critério Objetivo de Seleção do Vencedor
O arnés de teste (`fundamental.arnes.ts` via `npm run test:auto-fundamentals`) aplicou as seguintes travas:
- **Pré-requisitos eliminatórios**: rota 100% completa, zero pacotes órfãos, zero duplicatas, sem quebra do teto de caminhada de 120 m e ponto inicial estritamente preservado na primeira parada.
- **Função objetivo de vitória**: a tentativa com a **menor distância veicular total (`vehicleDistance`)** em metros.
- Das 330 tentativas, foram gravados apenas **3 arquivos JSON vencedores por caso** (1 para cada estratégia) na pasta `importaveis/` para inspeção visual e operacional no aplicativo.

### E. Variante de Âncoras: Móvel vs. Padrão
Além das estratégias de agrupamento, foram contrapostas duas abordagens de parada do carro:
- **Âncora Móvel (Otimizada)**: O veículo tem tolerância de até 60 m para estacionar em uma via de tráfego fluido ou arterial próxima, em vez de entrar na via imediata do endereço.
- **Âncora Padrão (Fixa)**: O veículo é obrigado a projetar a parada ortogonalmente em frente ao primeiro endereço do grupo.

---

## 3. Matriz Comparativa de Dados Reais

Os arquivos vencedores foram carregados no aplicativo e renderizados sobre o mapa real do Rio de Janeiro. A tabela a seguir consolida as métricas operacionais contra o gabarito humano:

### Roteiro 1 — Lagoa (`JQJE` · 65 pacotes · 51 endereços)

| Variante / Estratégia | Paradas | Distância Carro | Caminhada a Pé | Tempo Estimado | Δ Carro vs. Humano | Eficiência Agrupamento |
|---|:---:|:---:|:---:|:---:|:---:|---|
| **Referência Humana (`Minha rota.json`)** | **36** | **10,0 km** | **3,2 km** | **~1 h 58 min** | **Gabarito (0%)** | **1,42 end/parada** |
| **Com Agrupamento Inicial (Âncora Móvel)** | 39 | 11,5 km | 2,5 km | ~1 h 53 min | +1,5 km (+15%) | 1,31 end/parada |
| **Sem Agrupamento Inicial (Âncora Móvel)** | 39 | 11,2 km | 2,3 km | ~1 h 51 min | +1,2 km (+12%) | 1,31 end/parada |
| **Com Agrupamento Inicial (Âncora Padrão)** | 39 | 13,3 km | 2,0 km | ~1 h 52 min | +3,3 km (+33%) | Penalizado por via |
| **Sem Agrupamento Inicial (Âncora Padrão)** | 39 | 13,3 km | 2,0 km | ~1 h 52 min | +3,3 km (+33%) | Penalizado por via |
| **Sem Agrupamento (Individual)** | 51 | 12,8 km | 1,7 km | ~1 h 46 min | +2,8 km (+28%) | 1,00 end/parada |

### Roteiro 2 — Lagoa (`HWGA` · 77 pacotes · 59 endereços)

| Variante / Estratégia | Paradas | Distância Carro | Caminhada a Pé | Tempo Estimado | Δ Carro vs. Humano | Eficiência Agrupamento |
|---|:---:|:---:|:---:|:---:|:---:|---|
| **Referência Humana (`Minha rota.json`)** | **33** | **13,1 km** | **3,6 km** | **~2 h 19 min** | **Gabarito (0%)** | **1,79 end/parada** |
| **Sem Agrupamento (Individual)** | 59 | 13,4 km | 1,1 km | ~1 h 51 min | +0,3 km (+2,3%) | 1,00 end/parada |
| **Com Agrupamento Inicial** | 38 | 16,7 km | 4,1 km | ~2 h 34 min | +3,6 km (+27,5%) | 1,55 end/parada |
| **Sem Agrupamento Inicial** | 59 | 25,3 km | 5,2 km | ~3 h 09 min | **+12,2 km (+93%)** | **Colapso (0 fusões)** |

---

## 4. Diagnóstico Técnico e Raciocínios Subjacentes

### A. O Paradoxo do Roteiro Individual no Roteiro 2
No Roteiro 2, o resultado da variante **Sem Agrupamento (Individual)** parece à primeira vista excelente matematicamente: **13,4 km** de carro, praticamente empatado com os **13,1 km** do entregador humano (+300 metros). 

No entanto, essa rota é **inviável na prática operacional**:
1. **59 paradas veiculares**: O motorista é obrigado a desacelerar, procurar vaga, manobrar, estacionar, puxar freio de mão, desligar, descer, abrir o baú/porta-malas, pegar o pacote, bipar, entregar, retornar, embarcar, ligar o veículo e reingressar no fluxo da via **59 vezes**.
2. **Custo de Atrito Oculto**: Cada parada veicular consome entre 60 e 120 segundos apenas em procedimentos veiculares (fora a entrega do pacote). 59 paradas acarretam de **60 a 90 minutos de atrito puro** que não aparecem na fórmula de velocidade média do modelo.
3. **A Decisão do Entregador Humano**: O humano agrupou os 59 endereços em apenas **33 paradas**. Ele aceitou caminhar **3,6 km a pé** em circuitos de calçada (cerca de 100 metros por parada) para **eliminar 26 paradas de carro**.

### B. O Valor Crucial da Âncora Móvel (Tolerância de 60 m)
No Roteiro 1, a comparação direta entre âncoras comprovou:
- Com **Âncora Móvel**: **11,5 km** de carro.
- Com **Âncora Padrão**: **13,3 km** de carro (**+1,8 km de desperdício**).
- **Causa Física**: A âncora padrão força o carro a ir até a porta do primeiro endereço. Se esse endereço estiver localizado em uma travessa estreita, rua sem saída ou contramão com conversão proibida, o veículo é obrigado a fazer loops viários longos. A âncora móvel permite que o carro fique estacionado em uma via arterial de apoio enquanto o entregador faz o acesso ao imóvel a pé.

### C. A Falha Heurística do `unseeded-revisable` no Roteiro 2
No Roteiro 2, a estratégia sem agrupamento inicial explodiu para **25,3 km** (+93% vs. humano):
- **Causa**: Ao iniciar com 59 paradas avulsas e impor um orçamento limite de 24 partições no solver, o algoritmo avaliou apenas as combinações do primeiro nó com os 23 seguintes. Como o vizinho mais próximo ficava a mais de 70 metros (circuito fechado > 140 m, violando o teto de 120 m), nenhuma fusão foi aprovada. O algoritmo esgotou o orçamento sem fundir nenhum endereço, gerando uma ordenação desordenada de 59 paradas com múltiplos cruzamentos caóticos pelo bairro.

---

## 5. Aprendizados Chave para o Produto

1. **A Função Objetivo Precisa Penalizar Paradas Veiculares**:
   - Minimizar apenas `vehicleDistance` é insuficiente. Cada parada veicular deve carregar uma penalidade na função de custo equivalente a **+400 m de deslocamento** ou **+90 s de tempo**. Isso ensina o algoritmo a preferir caminhar 80 m a pé a fazer uma nova parada de carro.
2. **O Pré-agrupamento Espacial é Obrigatório**:
   - Abordagens sem pré-agrupamento (`unseeded`) falham ou colapsam com orçamentos de particionamento realistas. O agrupamento por densidade de calçada antes da otimização viária é essencial.
3. **Multi-start Exaustivo é Inviável em Dispositivos Móveis**:
   - Rodar 177 inícios levou quase 4 minutos em desktop multi-core. No celular (PWA), o cálculo deve ser instantâneo ou levar no máximo 3 a 5 segundos.
   - **Solução**: Heurística de extremidade (*convex hull*). Em vez de testar 60 inícios, testam-se apenas **4 a 6 pontos candidatos** situados nos vértices externos do polígono do romaneio e nas maiores concentrações de carga.
4. **Âncora Móvel é Indispensável em Vias Urbanas Reais**:
   - Manter a liberdade de reposicionar o veículo em até 60 m em vias estruturais evita trajetos viciosos em becos e vilas.

---

## 6. Framework e Protocolo para a Próxima Rodada de Testes

Para aplicar essas conclusões nas próximas rotas do corpus:

### A. Casos Selecionados para Validação
- **Caso 3: Ipanema (`V6CY` · 56 endereços)**: Malha viária estritamente ortogonal (grade de quarteirões planos). Perfeito para validar se a penalidade de parada elimina o zigue-zague entre avenidas paralelas.
- **Caso 6: Humaitá (`U38T` · 52 endereços)**: Malha com ruas sem saída, declividade acentuada e encostas. Ideal para testar a robustez das âncoras móveis em vias principais.

### B. Protocolo Matemático Ajustado
$$\text{Custo de Otimização} = \text{vehicleDistance} + (\text{número de paradas} \times 400\,\text{m}) + (\text{walkDistance} \times 0.5)$$

### C. Heurística de Início Rápido (*Fast Multi-start*)
1. Obter o *convex hull* (envoltória convexa) dos endereços do romaneio.
2. Identificar os 4 vértices extremos mais afastados.
3. Avaliar apenas esses 4 inícios candidatos com a nova função de custo.
4. Exportar a melhor rota resultante para validação visual e operacional no aplicativo.

### D. Critério de Aceite
- Número de paradas veiculares dentro de $\pm 10\%$ da referência humana.
- Distância veicular a no máximo $+15\%$ da rodagem do entregador humano.
