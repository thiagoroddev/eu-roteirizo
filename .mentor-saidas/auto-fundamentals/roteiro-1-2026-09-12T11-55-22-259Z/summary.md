# Otimização multi-início — roteiro 1

Execução roteiro-1-2026-09-12T11-55-22-259Z; estado completed; validade técnica complete-within-model; decisão humana pendente.
Foram avaliadas 153/153 tentativas: 51 endereços × 3 estratégias, em r60/c120.

`vehicleDistance` foi o único objetivo de seleção; `modeledTime` é apenas uma métrica secundária do mesmo vencedor.

| Estratégia | Estado | Início vencedor | Paradas | Veículo (m) | Caminhada (m) | Tempo modelado (s) | Δ veículo vs. manual (m) | JSON |
|---|---|---|---:|---:|---:|---:|---:|---|
| seeded-revisable | complete | pt_-22.98078,-43.20625 | 39 | 11564.0 | 1724.6 | 9447.0 | 1711.9 | 1-r60-c120-com-agrupamento-inicial.json |
| unseeded-revisable | complete | pt_-22.98154,-43.20528 | 51 | 11514.8 | 1056.5 | 8958.8 | 1662.6 | 1-r60-c120-sem-agrupamento-inicial.json |
| individual | complete | pt_-22.98154,-43.20528 | 51 | 11514.8 | 1007.3 | 8923.4 | 1662.6 | 1-r60-c120-sem-agrupamento.json |

Referência humana equivalente: 9852.1 m de veículo, 2604.9 m a pé e 9834.2 s modelados; aproximação externa separada no report.json.

Todas as tentativas estão compactadas em `report.json`; não existe um JSON importável por tentativa. A pasta `importaveis/` deve conter somente os três vencedores.

A inspeção humana do mapa e dos três JSONs continua obrigatória antes de qualquer promoção para o produto ou expansão a outros roteiros.
