# Otimização multi-início — roteiro 1

Execução roteiro-1-2026-09-12T11-29-09-098Z; estado completed; validade técnica complete-within-model; decisão humana pendente.
Foram avaliadas 153/153 tentativas: 51 endereços × 3 estratégias, em r60/c120.

`vehicleDistance` foi o único objetivo de seleção; `modeledTime` é apenas uma métrica secundária do mesmo vencedor.

| Estratégia | Estado | Início vencedor | Paradas | Veículo (m) | Caminhada (m) | Tempo modelado (s) | Δ veículo vs. manual (m) | JSON |
|---|---|---|---:|---:|---:|---:|---:|---|
| seeded-revisable | complete | pt_-22.97750,-43.19710 | 40 | 12701.1 | 1623.8 | 9538.1 | 2849.0 | 1-r60-c120-com-agrupamento-inicial.json |
| unseeded-revisable | complete | pt_-22.97730,-43.19700 | 51 | 13236.9 | 1056.5 | 9206.8 | 3384.8 | 1-r60-c120-sem-agrupamento-inicial.json |
| individual | complete | pt_-22.97730,-43.19700 | 51 | 13236.9 | 1007.3 | 9171.4 | 3384.8 | 1-r60-c120-sem-agrupamento.json |

Referência humana equivalente: 9852.1 m de veículo, 2604.9 m a pé e 9834.2 s modelados; aproximação externa separada no report.json.

Todas as tentativas estão compactadas em `report.json`; não existe um JSON importável por tentativa. A pasta `importaveis/` deve conter somente os três vencedores.

A inspeção humana do mapa e dos três JSONs continua obrigatória antes de qualquer promoção para o produto ou expansão a outros roteiros.
