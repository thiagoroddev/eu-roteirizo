# TASK-SPIKE-006 · A* por tempo contra A* atual

Gerado em 2026-10-07T10:55:51.325Z. Valores de custo: estimativas (DEFAULT_TIME_COSTS).

## 2026-07-06-V6CY-IPANEMA.json

- Pontos na matriz: 96; semaforos: 177 na malha de 188 no retangulo (overpass)
- Matriz: atual 11201 ms, por tempo 555 ms (**0.05x**)
- Pares com distancia diferente (> 1 m): 1412 de 9120

| Receita | Ordem mudou | Tempo total atual (s) | Tempo total por tempo (s) | Veiculo atual (m) | Veiculo por tempo (m) |
|---|---|---|---|---|---|
| imported-order-individual | nao | 13226 | 14276 | 18333 | 17897 |
| nearest-neighbor-road-v1 | nao | 11980 | 12440 | 9683 | 9257 |
| two-opt-directed-v1 | sim | 11980 | 12434 | 9683 | 9233 |

## 2026-09-25-9D6V-IPANEMA.json

- Pontos na matriz: 112; semaforos: 142 na malha de 152 no retangulo (overpass)
- Matriz: atual 19170 ms, por tempo 853 ms (**0.04x**)
- Pares com distancia diferente (> 1 m): 4086 de 12432

| Receita | Ordem mudou | Tempo total atual (s) | Tempo total por tempo (s) | Veiculo atual (m) | Veiculo por tempo (m) |
|---|---|---|---|---|---|
| imported-order-individual | nao | 16269 | 16915 | 25712 | 21929 |
| nearest-neighbor-road-v1 | sim | 13959 | 14409 | 9675 | 8962 |
| two-opt-directed-v1 | sim | 13959 | 14409 | 9675 | 8962 |

## 2026-09-29-ES9Q-IPANEMA.json

- Pontos na matriz: 130; semaforos: 0 na malha de 0 no retangulo (unavailable)
- Matriz: atual 21614 ms, por tempo 818 ms (**0.04x**)
- Pares com distancia diferente (> 1 m): 4342 de 16770

| Receita | Ordem mudou | Tempo total atual (s) | Tempo total por tempo (s) | Veiculo atual (m) | Veiculo por tempo (m) |
|---|---|---|---|---|---|
| imported-order-individual | nao | 15697 | 15322 | 23353 | 22461 |
| nearest-neighbor-road-v1 | sim | 14147 | 13627 | 12593 | 9772 |
| two-opt-directed-v1 | sim | 14089 | 13627 | 12191 | 9772 |
