# Relatório de Benchmark Comparativo: Google OR-Tools vs Heurísticas

- **ID da Rodada:** `benchmark-series-2026-10-12T01-46-46-174Z-s01-r25`
- **Gerado em:** 2026-10-12T01:49:34.554Z
- **Cenário:** Synthetic baseline quality control (8 deliveries) (8 entregas, 8 pacotes)
- **Motor de Rotas:** `local`
- **Fórmula da Bancada (Juiz Comum):** Tempo Operacional Modelado (seconds)
- **Tempo medido das matrizes viárias:** **2.9654720000107773 ms** (soma de matrix.started/completed)
- **Preparação comum integral:** **4 ms** (inclui etapas além da matriz)
- **Matriz deliveries:** 0.29880300001241267 ms
- **Matriz stops:** 2.6666689999983646 ms
- **Servidor OR-Tools:** http://127.0.0.1:5050 (Online · v9.15.6755)

## 1 · Isolamento Metodológico e Garantia de Solução

> [!IMPORTANT]
> **Isolamento de Tempos Computacionais:**
> - **Tempo da matriz:** intervalo medido pelos eventos `matrix.started` e `matrix.completed`; a matriz dirigida é compartilhada pelas receitas da rodada.
> - **Preparação comum (`commonPreparationMs`):** inclui a construção das matrizes e demais preparação, como agrupamento; não deve ser chamada de tempo da matriz.
> - **Tempo do Solver (solveDurationMs):** Tempo de processamento interno da biblioteca C++ OR-Tools, medido no processo Python e isolado de latência de IPC ou overhead de preparação.
> - **Duração Total da Receita (executionDurationMs):** Tempo total consumido no ciclo de vida da receita pelo runner.

> [!NOTE]
> **Discriminação de Status Heurístico vs Ótimo Global:**
> O status `ROUTING_SUCCESS` gerado pelo Google OR-Tools atesta que uma **solução viável** (respeitando todas as restrições de trânsito e fluxo) foi alcançada pelo algoritmo Guided Local Search dentro do orçamento de tempo concedido. **Não equivale a uma prova matemática de ótimo global** (que exigiria Branch-and-Cut exaustivo). A qualidade relativa é aferida de forma neutra e uniforme pelo score da bancada.

## 2 · Tabela Comparativa de Resultados

| Receita | Categoria | Métrica Solver | Limite | Status | Score | Dist. Veículo (m) | Tempo Veículo (s) | Tempo a Pé (s) | Solver (ms) | Total (ms) | Δ Score vs Base |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Vizinho Mais Próximo (Nearest Neighbor) | baseline (individual) | - | - | HEURÍSTICA LOCAL | 1962.0 | 5296 | 762 | 0 | - | 0 ms | +3.5% |
| Inserção Mais Econômica (Cheapest Insertion) | baseline (individual) | - | - | HEURÍSTICA LOCAL | 1896.0 | 4840 | 696 | 0 | - | 0 ms | 0.0% |
| Relocate / Or-opt 1 (com Construtor NN) | baseline (individual) | - | - | HEURÍSTICA LOCAL | 1962.0 | 5296 | 762 | 0 | - | 1 ms | +3.5% |
| Vizinho Mais Próximo sobre Paradas | baseline (grouped) | - | - | HEURÍSTICA LOCAL | 1852.0 | 4535 | 652 | 0 | - | 0 ms | 0.0% |
| Inserção Mais Econômica sobre Paradas | baseline (grouped) | - | - | HEURÍSTICA LOCAL | 1852.0 | 4535 | 652 | 0 | - | 0 ms | 0.0% |
| Relocate / Or-opt 1 sobre Paradas | baseline (grouped) | - | - | HEURÍSTICA LOCAL | 1852.0 | 4535 | 652 | 0 | - | 1 ms | 0.0% |
| OR-Tools Ind (Tempo 1s) | ortools (individual) | Duração | 1s | VIÁVEL (ROUTING_SUCCESS) | 1852.0 | 4535 | 652 | 0 | 1000 ms | 1002 ms | **-2.3%** |
| OR-Tools Ind (Distância 1s) | ortools (individual) | Distância | 1s | VIÁVEL (ROUTING_SUCCESS) | 1852.0 | 4535 | 652 | 0 | 1000 ms | 1003 ms | **-2.3%** |
| OR-Tools Grp (Tempo 1s) | ortools (grouped) | Duração | 1s | VIÁVEL (ROUTING_SUCCESS) | 1852.0 | 4535 | 652 | 0 | 1000 ms | 1002 ms | 0.0% |
| OR-Tools Grp (Distância 1s) | ortools (grouped) | Distância | 1s | VIÁVEL (ROUTING_SUCCESS) | 1852.0 | 4535 | 652 | 0 | 1000 ms | 1003 ms | 0.0% |

## 3 · Destaques Comparativos e Conclusões

### Modalidade Individual (Entregas Independentes)
- **Melhor Baseline:** `Inserção Mais Econômica (Cheapest Insertion)` (Score: 1896.0, Distância: 4840 m)
- **Melhor OR-Tools:** `OR-Tools Ind (Tempo 1s)` (Score: 1852.0, Distância: 4535 m, Solver: 1000 ms)
- **Impacto no Score:** -2.3% | **Impacto na Distância:** -6.3%

### Modalidade Paradas Agrupadas
- **Melhor Baseline:** `Vizinho Mais Próximo sobre Paradas` (Score: 1852.0, Distância: 4535 m)
- **Melhor OR-Tools:** `OR-Tools Grp (Tempo 1s)` (Score: 1852.0, Distância: 4535 m, Solver: 1000 ms)
- **Impacto no Score:** 0.0% | **Impacto na Distância:** 0.0%

---
*Gerado automaticamente pelo harness CLI do routing-lab (`benchmarkOrtools.ts`)*
