# Relatório de Benchmark Comparativo: Google OR-Tools vs Heurísticas

- **ID da Rodada:** `benchmark-series-2026-10-12T01-46-46-174Z-s02-r19`
- **Gerado em:** 2026-10-12T01:51:28.327Z
- **Cenário:** Controle: cinco pacotes, três endereços (3 entregas, 5 pacotes)
- **Motor de Rotas:** `local`
- **Fórmula da Bancada (Juiz Comum):** Tempo Operacional Modelado (seconds)
- **Tempo medido das matrizes viárias:** **0.18350599997211248 ms** (soma de matrix.started/completed)
- **Preparação comum integral:** **2 ms** (inclui etapas além da matriz)
- **Matriz deliveries:** 0.09908900002483279 ms
- **Matriz stops:** 0.08441699994727969 ms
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
| Vizinho Mais Próximo (Nearest Neighbor) | baseline (individual) | - | - | HEURÍSTICA LOCAL | 610.8 | 200 | 29 | 72 | - | 0 ms | 0.0% |
| Inserção Mais Econômica (Cheapest Insertion) | baseline (individual) | - | - | HEURÍSTICA LOCAL | 610.8 | 200 | 29 | 72 | - | 0 ms | 0.0% |
| Relocate / Or-opt 1 (com Construtor NN) | baseline (individual) | - | - | HEURÍSTICA LOCAL | 610.8 | 200 | 29 | 72 | - | 0 ms | 0.0% |
| Vizinho Mais Próximo sobre Paradas | baseline (grouped) | - | - | HEURÍSTICA LOCAL | 620.0 | 270 | 38 | 72 | - | 0 ms | +1.5% |
| Inserção Mais Econômica sobre Paradas | baseline (grouped) | - | - | HEURÍSTICA LOCAL | 610.8 | 200 | 29 | 72 | - | 0 ms | 0.0% |
| Relocate / Or-opt 1 sobre Paradas | baseline (grouped) | - | - | HEURÍSTICA LOCAL | 620.0 | 270 | 38 | 72 | - | 0 ms | +1.5% |
| OR-Tools Ind (Tempo 1s) | ortools (individual) | Duração | 1s | VIÁVEL (ROUTING_SUCCESS) | 610.8 | 200 | 29 | 72 | 1000 ms | 1002 ms | 0.0% |
| OR-Tools Ind (Distância 1s) | ortools (individual) | Distância | 1s | VIÁVEL (ROUTING_SUCCESS) | 610.8 | 200 | 29 | 72 | 1000 ms | 1002 ms | 0.0% |
| OR-Tools Grp (Tempo 1s) | ortools (grouped) | Duração | 1s | VIÁVEL (ROUTING_SUCCESS) | 610.8 | 200 | 29 | 72 | 1000 ms | 1004 ms | 0.0% |
| OR-Tools Grp (Distância 1s) | ortools (grouped) | Distância | 1s | VIÁVEL (ROUTING_SUCCESS) | 610.8 | 200 | 29 | 72 | 1000 ms | 1002 ms | 0.0% |

## 3 · Destaques Comparativos e Conclusões

### Modalidade Individual (Entregas Independentes)
- **Melhor Baseline:** `Vizinho Mais Próximo (Nearest Neighbor)` (Score: 610.8, Distância: 200 m)
- **Melhor OR-Tools:** `OR-Tools Ind (Tempo 1s)` (Score: 610.8, Distância: 200 m, Solver: 1000 ms)
- **Impacto no Score:** 0.0% | **Impacto na Distância:** 0.0%

### Modalidade Paradas Agrupadas
- **Melhor Baseline:** `Inserção Mais Econômica sobre Paradas` (Score: 610.8, Distância: 200 m)
- **Melhor OR-Tools:** `OR-Tools Grp (Tempo 1s)` (Score: 610.8, Distância: 200 m, Solver: 1000 ms)
- **Impacto no Score:** 0.0% | **Impacto na Distância:** 0.0%

---
*Gerado automaticamente pelo harness CLI do routing-lab (`benchmarkOrtools.ts`)*
