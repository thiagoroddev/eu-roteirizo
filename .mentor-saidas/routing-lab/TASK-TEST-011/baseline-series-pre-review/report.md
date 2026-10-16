# Série de baseline benchmark-series-2026-10-12T01-55-53-581Z

- Repetições por cenário: 30
- Orçamento OR-Tools: 1 s
- Execução serial: sim · sem aquecimento descartado (todas as repetições entram no relatório)
- Ambiente: v26.10.0 · linux 7.0.0-38-generic · x64 · Intel(R) Core(TM) i5-10400F CPU @ 2.90GHz

Falhas permanecem no denominador. `missing` inclui falhas ou métricas não aplicáveis; as falhas de tentativa são discriminadas em coluna própria. p95 só é liberado com pelo menos 20 observações válidas; os valores brutos ficam nos manifestos e matrizes de cada amostra.

## Resultados por cenário, receita e modalidade

| Cenário | Receita | Modalidade | Falhas | Incomparáveis | Operações p50/p95 | Score p50/p95 | Distância (m) p50/p95 | Tempo veículo (s) p50/p95 | Execução (ms) p50/p95 | Solver (ms) p50/p95 | Fingerprint estável | Classificação |
|---|---|---|--:|--:|---:|---:|---:|---:|---:|---:|---|---|
| __utilidades-back-office__/routing-lab/node/__fixtures__/benchmark-quality-8.json | Vizinho Mais Próximo (Nearest Neighbor) | individual | 0/30 | 0 | 28 / 28 | 1962 / 1962 | 5296 / 5296 | 762 / 762 | 0 / 1 | — / — | sim | inconclusivo |
| __utilidades-back-office__/routing-lab/node/__fixtures__/benchmark-quality-8.json | Inserção Mais Econômica (Cheapest Insertion) | individual | 0/30 | 0 | 84 / 84 | 1896 / 1896 | 4840 / 4840 | 696 / 696 | 0 / 0 | — / — | sim | inconclusivo |
| __utilidades-back-office__/routing-lab/node/__fixtures__/benchmark-quality-8.json | Relocate / Or-opt 1 (com Construtor NN) | individual | 0/30 | 0 | 84 / 84 | 1962 / 1962 | 5296 / 5296 | 762 / 762 | 0 / 1 | — / — | sim | inconclusivo |
| __utilidades-back-office__/routing-lab/node/__fixtures__/benchmark-quality-8.json | Vizinho Mais Próximo sobre Paradas | grouped | 0/30 | 0 | 28 / 28 | 1852 / 1852 | 4535 / 4535 | 652 / 652 | 0 / 1 | — / — | sim | comportamento normal |
| __utilidades-back-office__/routing-lab/node/__fixtures__/benchmark-quality-8.json | Inserção Mais Econômica sobre Paradas | grouped | 0/30 | 0 | 154 / 154 | 1852 / 1852 | 4535 / 4535 | 652 / 652 | 0 / 1 | — / — | sim | comportamento normal |
| __utilidades-back-office__/routing-lab/node/__fixtures__/benchmark-quality-8.json | Relocate / Or-opt 1 sobre Paradas | grouped | 0/30 | 0 | 84 / 84 | 1852 / 1852 | 4535 / 4535 | 652 / 652 | 0 / 1 | — / — | sim | comportamento normal |
| __utilidades-back-office__/routing-lab/node/__fixtures__/benchmark-quality-8.json | OR-Tools Ind (Tempo 1s) | individual | 0/30 | 0 | 10000 / 10010 | 1852 / 1852 | 4535 / 4535 | 652 / 652 | 1003 / 1007 | 1000 / 1001 | sim | comportamento normal |
| __utilidades-back-office__/routing-lab/node/__fixtures__/benchmark-quality-8.json | OR-Tools Ind (Distância 1s) | individual | 0/30 | 0 | 10000 / 10000 | 1852 / 1852 | 4535 / 4535 | 652 / 652 | 1003 / 1004 | 1000 / 1000 | sim | comportamento normal |
| __utilidades-back-office__/routing-lab/node/__fixtures__/benchmark-quality-8.json | OR-Tools Grp (Tempo 1s) | grouped | 0/30 | 0 | 10000 / 10010 | 1852 / 1852 | 4535 / 4535 | 652 / 652 | 1002 / 1004 | 1000 / 1001 | sim | comportamento normal |
| __utilidades-back-office__/routing-lab/node/__fixtures__/benchmark-quality-8.json | OR-Tools Grp (Distância 1s) | grouped | 0/30 | 0 | 10000 / 10000 | 1852 / 1852 | 4535 / 4535 | 652 / 652 | 1003 / 1004 | 1000 / 1000 | sim | comportamento normal |
| .mentor-saidas/routing-lab/TASK-RF-095/control/scenario.json | Vizinho Mais Próximo (Nearest Neighbor) | individual | 0/30 | 0 | 3 / 3 | 610.799999999976 / 610.799999999976 | 199.99999999983308 / 199.99999999983308 | 28.799999999975963 / 28.799999999975963 | 0 / 1 | — / — | sim | comportamento normal |
| .mentor-saidas/routing-lab/TASK-RF-095/control/scenario.json | Inserção Mais Econômica (Cheapest Insertion) | individual | 0/30 | 0 | 4 / 4 | 610.799999999976 / 610.799999999976 | 199.99999999983308 / 199.99999999983308 | 28.799999999975963 / 28.799999999975963 | 0 / 0 | — / — | sim | comportamento normal |
| .mentor-saidas/routing-lab/TASK-RF-095/control/scenario.json | Relocate / Or-opt 1 (com Construtor NN) | individual | 0/30 | 0 | 9 / 9 | 610.799999999976 / 610.799999999976 | 199.99999999983308 / 199.99999999983308 | 28.799999999975963 / 28.799999999975963 | 0 / 0 | — / — | sim | comportamento normal |
| .mentor-saidas/routing-lab/TASK-RF-095/control/scenario.json | Vizinho Mais Próximo sobre Paradas | grouped | 0/30 | 0 | 3 / 3 | 620 / 620 | 270 / 270 | 38 / 38 | 0 / 1 | — / — | sim | comportamento normal |
| .mentor-saidas/routing-lab/TASK-RF-095/control/scenario.json | Inserção Mais Econômica sobre Paradas | grouped | 0/30 | 0 | 9 / 9 | 610.799999999976 / 610.799999999976 | 199.99999999983308 / 199.99999999983308 | 28.799999999975963 / 28.799999999975963 | 0 / 1 | — / — | sim | comportamento normal |
| .mentor-saidas/routing-lab/TASK-RF-095/control/scenario.json | Relocate / Or-opt 1 sobre Paradas | grouped | 0/30 | 0 | 9 / 9 | 620 / 620 | 270 / 270 | 38 / 38 | 0 / 1 | — / — | sim | comportamento normal |
| .mentor-saidas/routing-lab/TASK-RF-095/control/scenario.json | OR-Tools Ind (Tempo 1s) | individual | 0/30 | 0 | 10000 / 10000 | 610.799999999976 / 610.799999999976 | 199.99999999983308 / 199.99999999983308 | 28.799999999975963 / 28.799999999975963 | 1002 / 1003 | 1000 / 1000 | sim | comportamento normal |
| .mentor-saidas/routing-lab/TASK-RF-095/control/scenario.json | OR-Tools Ind (Distância 1s) | individual | 0/30 | 0 | 10000 / 10000 | 610.799999999976 / 610.799999999976 | 199.99999999983308 / 199.99999999983308 | 28.799999999975963 / 28.799999999975963 | 1002 / 1003 | 1000 / 1000 | sim | comportamento normal |
| .mentor-saidas/routing-lab/TASK-RF-095/control/scenario.json | OR-Tools Grp (Tempo 1s) | grouped | 0/30 | 0 | 10000 / 10000 | 610.799999999976 / 610.799999999976 | 199.99999999983308 / 199.99999999983308 | 28.799999999975963 / 28.799999999975963 | 1002 / 1003 | 1000 / 1000 | sim | comportamento normal |
| .mentor-saidas/routing-lab/TASK-RF-095/control/scenario.json | OR-Tools Grp (Distância 1s) | grouped | 0/30 | 0 | 10000 / 10000 | 610.799999999976 / 610.799999999976 | 199.99999999983308 / 199.99999999983308 | 28.799999999975963 / 28.799999999975963 | 1002 / 1003 | 1000 / 1000 | sim | comportamento normal |

## Preparação e matrizes

p50/p95 nearest-rank em milissegundos, por cenário, fingerprint e fase:

| Cenário | Fase | p50 | p95 | Mín. | Máx. | n/solicitadas | Incomparáveis | Fingerprint estável | p95 comparável |
|---|---|---:|---:|---:|---:|---:|---:|---|---|
| __utilidades-back-office__/routing-lab/node/__fixtures__/benchmark-quality-8.json | commonPreparationMs | 4 | 6 | 2 | 8 | 30/30 | 0 | sim | sim |
| __utilidades-back-office__/routing-lab/node/__fixtures__/benchmark-quality-8.json | matrix:deliveries | 1.320023999986006 | 1.7177480000027572 | 0.29020700001274236 | 2.6771640000000048 | 30/30 | 0 | sim | sim |
| __utilidades-back-office__/routing-lab/node/__fixtures__/benchmark-quality-8.json | matrix:stops | 1.2254959999991115 | 1.5297759999812115 | 0.6130439999997179 | 1.5818770000041695 | 30/30 | 0 | sim | sim |
| .mentor-saidas/routing-lab/TASK-RF-095/control/scenario.json | commonPreparationMs | 2 | 3 | 1 | 4 | 30/30 | 0 | sim | sim |
| .mentor-saidas/routing-lab/TASK-RF-095/control/scenario.json | matrix:deliveries | 0.1281279999529943 | 0.5218819999718107 | 0.09048700000857934 | 1.2674709999992047 | 30/30 | 0 | sim | sim |
| .mentor-saidas/routing-lab/TASK-RF-095/control/scenario.json | matrix:stops | 0.10557700000936165 | 0.23513899999670684 | 0.07781499996781349 | 0.4280269999871962 | 30/30 | 0 | sim | sim |

## Matrizes e auditoria

Cada arquivo `samples/*/manifest.json` conserva fingerprints, fórmula, motor, tentativas e métricas. `matrices.json` contém as linhas dirigidas capturadas, com provedor e valor normalizado. Uma matriz de custo zero para coordenadas distintas ou um fingerprint variante torna a comparação inconclusiva, sem inferir defeito.

- benchmark-series-2026-10-12T01-55-53-581Z-s01-r01: completed; 10 tentativas, 0 falhas; inconclusivo. Evidência: samples/s01-r01/manifest.json, samples/s01-r01/matrices.json, samples/s01-r01/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s01-r02: completed; 10 tentativas, 0 falhas; inconclusivo. Evidência: samples/s01-r02/manifest.json, samples/s01-r02/matrices.json, samples/s01-r02/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s01-r03: completed; 10 tentativas, 0 falhas; inconclusivo. Evidência: samples/s01-r03/manifest.json, samples/s01-r03/matrices.json, samples/s01-r03/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s01-r04: completed; 10 tentativas, 0 falhas; inconclusivo. Evidência: samples/s01-r04/manifest.json, samples/s01-r04/matrices.json, samples/s01-r04/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s01-r05: completed; 10 tentativas, 0 falhas; inconclusivo. Evidência: samples/s01-r05/manifest.json, samples/s01-r05/matrices.json, samples/s01-r05/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s01-r06: completed; 10 tentativas, 0 falhas; inconclusivo. Evidência: samples/s01-r06/manifest.json, samples/s01-r06/matrices.json, samples/s01-r06/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s01-r07: completed; 10 tentativas, 0 falhas; inconclusivo. Evidência: samples/s01-r07/manifest.json, samples/s01-r07/matrices.json, samples/s01-r07/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s01-r08: completed; 10 tentativas, 0 falhas; inconclusivo. Evidência: samples/s01-r08/manifest.json, samples/s01-r08/matrices.json, samples/s01-r08/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s01-r09: completed; 10 tentativas, 0 falhas; inconclusivo. Evidência: samples/s01-r09/manifest.json, samples/s01-r09/matrices.json, samples/s01-r09/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s01-r10: completed; 10 tentativas, 0 falhas; inconclusivo. Evidência: samples/s01-r10/manifest.json, samples/s01-r10/matrices.json, samples/s01-r10/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s01-r11: completed; 10 tentativas, 0 falhas; inconclusivo. Evidência: samples/s01-r11/manifest.json, samples/s01-r11/matrices.json, samples/s01-r11/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s01-r12: completed; 10 tentativas, 0 falhas; inconclusivo. Evidência: samples/s01-r12/manifest.json, samples/s01-r12/matrices.json, samples/s01-r12/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s01-r13: completed; 10 tentativas, 0 falhas; inconclusivo. Evidência: samples/s01-r13/manifest.json, samples/s01-r13/matrices.json, samples/s01-r13/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s01-r14: completed; 10 tentativas, 0 falhas; inconclusivo. Evidência: samples/s01-r14/manifest.json, samples/s01-r14/matrices.json, samples/s01-r14/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s01-r15: completed; 10 tentativas, 0 falhas; inconclusivo. Evidência: samples/s01-r15/manifest.json, samples/s01-r15/matrices.json, samples/s01-r15/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s01-r16: completed; 10 tentativas, 0 falhas; inconclusivo. Evidência: samples/s01-r16/manifest.json, samples/s01-r16/matrices.json, samples/s01-r16/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s01-r17: completed; 10 tentativas, 0 falhas; inconclusivo. Evidência: samples/s01-r17/manifest.json, samples/s01-r17/matrices.json, samples/s01-r17/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s01-r18: completed; 10 tentativas, 0 falhas; inconclusivo. Evidência: samples/s01-r18/manifest.json, samples/s01-r18/matrices.json, samples/s01-r18/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s01-r19: completed; 10 tentativas, 0 falhas; inconclusivo. Evidência: samples/s01-r19/manifest.json, samples/s01-r19/matrices.json, samples/s01-r19/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s01-r20: completed; 10 tentativas, 0 falhas; inconclusivo. Evidência: samples/s01-r20/manifest.json, samples/s01-r20/matrices.json, samples/s01-r20/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s01-r21: completed; 10 tentativas, 0 falhas; inconclusivo. Evidência: samples/s01-r21/manifest.json, samples/s01-r21/matrices.json, samples/s01-r21/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s01-r22: completed; 10 tentativas, 0 falhas; inconclusivo. Evidência: samples/s01-r22/manifest.json, samples/s01-r22/matrices.json, samples/s01-r22/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s01-r23: completed; 10 tentativas, 0 falhas; inconclusivo. Evidência: samples/s01-r23/manifest.json, samples/s01-r23/matrices.json, samples/s01-r23/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s01-r24: completed; 10 tentativas, 0 falhas; inconclusivo. Evidência: samples/s01-r24/manifest.json, samples/s01-r24/matrices.json, samples/s01-r24/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s01-r25: completed; 10 tentativas, 0 falhas; inconclusivo. Evidência: samples/s01-r25/manifest.json, samples/s01-r25/matrices.json, samples/s01-r25/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s01-r26: completed; 10 tentativas, 0 falhas; inconclusivo. Evidência: samples/s01-r26/manifest.json, samples/s01-r26/matrices.json, samples/s01-r26/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s01-r27: completed; 10 tentativas, 0 falhas; inconclusivo. Evidência: samples/s01-r27/manifest.json, samples/s01-r27/matrices.json, samples/s01-r27/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s01-r28: completed; 10 tentativas, 0 falhas; inconclusivo. Evidência: samples/s01-r28/manifest.json, samples/s01-r28/matrices.json, samples/s01-r28/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s01-r29: completed; 10 tentativas, 0 falhas; inconclusivo. Evidência: samples/s01-r29/manifest.json, samples/s01-r29/matrices.json, samples/s01-r29/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s01-r30: completed; 10 tentativas, 0 falhas; inconclusivo. Evidência: samples/s01-r30/manifest.json, samples/s01-r30/matrices.json, samples/s01-r30/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s02-r01: completed; 10 tentativas, 0 falhas; comportamento normal. Evidência: samples/s02-r01/manifest.json, samples/s02-r01/matrices.json, samples/s02-r01/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s02-r02: completed; 10 tentativas, 0 falhas; comportamento normal. Evidência: samples/s02-r02/manifest.json, samples/s02-r02/matrices.json, samples/s02-r02/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s02-r03: completed; 10 tentativas, 0 falhas; comportamento normal. Evidência: samples/s02-r03/manifest.json, samples/s02-r03/matrices.json, samples/s02-r03/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s02-r04: completed; 10 tentativas, 0 falhas; comportamento normal. Evidência: samples/s02-r04/manifest.json, samples/s02-r04/matrices.json, samples/s02-r04/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s02-r05: completed; 10 tentativas, 0 falhas; comportamento normal. Evidência: samples/s02-r05/manifest.json, samples/s02-r05/matrices.json, samples/s02-r05/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s02-r06: completed; 10 tentativas, 0 falhas; comportamento normal. Evidência: samples/s02-r06/manifest.json, samples/s02-r06/matrices.json, samples/s02-r06/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s02-r07: completed; 10 tentativas, 0 falhas; comportamento normal. Evidência: samples/s02-r07/manifest.json, samples/s02-r07/matrices.json, samples/s02-r07/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s02-r08: completed; 10 tentativas, 0 falhas; comportamento normal. Evidência: samples/s02-r08/manifest.json, samples/s02-r08/matrices.json, samples/s02-r08/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s02-r09: completed; 10 tentativas, 0 falhas; comportamento normal. Evidência: samples/s02-r09/manifest.json, samples/s02-r09/matrices.json, samples/s02-r09/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s02-r10: completed; 10 tentativas, 0 falhas; comportamento normal. Evidência: samples/s02-r10/manifest.json, samples/s02-r10/matrices.json, samples/s02-r10/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s02-r11: completed; 10 tentativas, 0 falhas; comportamento normal. Evidência: samples/s02-r11/manifest.json, samples/s02-r11/matrices.json, samples/s02-r11/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s02-r12: completed; 10 tentativas, 0 falhas; comportamento normal. Evidência: samples/s02-r12/manifest.json, samples/s02-r12/matrices.json, samples/s02-r12/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s02-r13: completed; 10 tentativas, 0 falhas; comportamento normal. Evidência: samples/s02-r13/manifest.json, samples/s02-r13/matrices.json, samples/s02-r13/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s02-r14: completed; 10 tentativas, 0 falhas; comportamento normal. Evidência: samples/s02-r14/manifest.json, samples/s02-r14/matrices.json, samples/s02-r14/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s02-r15: completed; 10 tentativas, 0 falhas; comportamento normal. Evidência: samples/s02-r15/manifest.json, samples/s02-r15/matrices.json, samples/s02-r15/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s02-r16: completed; 10 tentativas, 0 falhas; comportamento normal. Evidência: samples/s02-r16/manifest.json, samples/s02-r16/matrices.json, samples/s02-r16/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s02-r17: completed; 10 tentativas, 0 falhas; comportamento normal. Evidência: samples/s02-r17/manifest.json, samples/s02-r17/matrices.json, samples/s02-r17/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s02-r18: completed; 10 tentativas, 0 falhas; comportamento normal. Evidência: samples/s02-r18/manifest.json, samples/s02-r18/matrices.json, samples/s02-r18/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s02-r19: completed; 10 tentativas, 0 falhas; comportamento normal. Evidência: samples/s02-r19/manifest.json, samples/s02-r19/matrices.json, samples/s02-r19/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s02-r20: completed; 10 tentativas, 0 falhas; comportamento normal. Evidência: samples/s02-r20/manifest.json, samples/s02-r20/matrices.json, samples/s02-r20/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s02-r21: completed; 10 tentativas, 0 falhas; comportamento normal. Evidência: samples/s02-r21/manifest.json, samples/s02-r21/matrices.json, samples/s02-r21/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s02-r22: completed; 10 tentativas, 0 falhas; comportamento normal. Evidência: samples/s02-r22/manifest.json, samples/s02-r22/matrices.json, samples/s02-r22/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s02-r23: completed; 10 tentativas, 0 falhas; comportamento normal. Evidência: samples/s02-r23/manifest.json, samples/s02-r23/matrices.json, samples/s02-r23/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s02-r24: completed; 10 tentativas, 0 falhas; comportamento normal. Evidência: samples/s02-r24/manifest.json, samples/s02-r24/matrices.json, samples/s02-r24/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s02-r25: completed; 10 tentativas, 0 falhas; comportamento normal. Evidência: samples/s02-r25/manifest.json, samples/s02-r25/matrices.json, samples/s02-r25/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s02-r26: completed; 10 tentativas, 0 falhas; comportamento normal. Evidência: samples/s02-r26/manifest.json, samples/s02-r26/matrices.json, samples/s02-r26/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s02-r27: completed; 10 tentativas, 0 falhas; comportamento normal. Evidência: samples/s02-r27/manifest.json, samples/s02-r27/matrices.json, samples/s02-r27/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s02-r28: completed; 10 tentativas, 0 falhas; comportamento normal. Evidência: samples/s02-r28/manifest.json, samples/s02-r28/matrices.json, samples/s02-r28/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s02-r29: completed; 10 tentativas, 0 falhas; comportamento normal. Evidência: samples/s02-r29/manifest.json, samples/s02-r29/matrices.json, samples/s02-r29/audit.json.
- benchmark-series-2026-10-12T01-55-53-581Z-s02-r30: completed; 10 tentativas, 0 falhas; comportamento normal. Evidência: samples/s02-r30/manifest.json, samples/s02-r30/matrices.json, samples/s02-r30/audit.json.

## Limites

O oráculo exato só cobre tempo veicular individual com até oito entregas na matriz observada. Um gap de qualidade não é automaticamente defeito; agrupamento, dados de rua real e ausência de baseline humana histórica permanecem inconclusivos. Agregar pacotes no mesmo endereço canônico é normal quando o multiconjunto de pacotes passa na auditoria.

Controle 3 endereços/5 pacotes: **comportamento normal** (agregação por endereço canônico não exige um marcador por pacote).
