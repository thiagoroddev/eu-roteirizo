# Otimização multi-início — roteiro 2

Execução roteiro-2-2026-09-12T12-14-05-947Z; estado completed; validade técnica complete-within-model; decisão humana pendente.
Foram avaliadas 177/177 tentativas: 59 endereços × 3 estratégias, em r60/c120.

`vehicleDistance` foi o único objetivo de seleção; `modeledTime` é apenas uma métrica secundária do mesmo vencedor.

| Estratégia | Estado | Início vencedor | Paradas | Veículo (m) | Caminhada (m) | Tempo modelado (s) | Δ veículo vs. manual (m) | JSON |
|---|---|---|---:|---:|---:|---:|---:|---|
| seeded-revisable | complete | pt_-22.97509,-43.19861 | 38 | 12123.3 | 4092.1 | 12312.1 | 997.3 | 2-r60-c120-com-agrupamento-inicial.json |
| unseeded-revisable | complete | pt_-22.97511,-43.19847 | 59 | 12207.8 | 5245.0 | 13154.3 | 1081.7 | 2-r60-c120-sem-agrupamento-inicial.json |
| individual | complete | pt_-22.97511,-43.19847 | 59 | 13391.6 | 1138.6 | 10368.2 | 2265.6 | 2-r60-c120-sem-agrupamento.json |

Referência humana equivalente: 11126.0 m de veículo, 2984.3 m a pé e 11370.8 s modelados; aproximação externa separada no report.json.

Todas as tentativas estão compactadas em `report.json`; não existe um JSON importável por tentativa. A pasta `importaveis/` deve conter somente os três vencedores.

A inspeção humana do mapa e dos três JSONs continua obrigatória antes de qualquer promoção para o produto ou expansão a outros roteiros.
