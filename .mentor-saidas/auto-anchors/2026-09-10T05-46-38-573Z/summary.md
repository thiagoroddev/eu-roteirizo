# Comparação espacial de âncoras

Execução: 2026-09-10T05-46-38-573Z. Estado: complete-spatial-evaluation.

20/20 romaneios; 5 referências humanas; 240/240 cenários; 117 verificações de outra rua (repetidas por raio/passo compatível).

| Raio (m) | Passo (m) | Casos sem pendência | Locais pendentes¹ | Grupos provisórios¹ | Maior mediana (ms) | Maior p95 (ms) |
|---:|---:|---:|---:|---:|---:|---:|
| 30 | 5 | 4/20 | 39 | 664 | 109.8 | 116.4 |
| 30 | 10 | 4/20 | 39 | 665 | 97.4 | 103.7 |
| 30 | 20 | 4/20 | 39 | 665 | 106.4 | 121.6 |
| 60 | 5 | 18/20 | 2 | 430 | 102.0 | 114.3 |
| 60 | 10 | 18/20 | 2 | 430 | 120.7 | 153.3 |
| 60 | 20 | 18/20 | 2 | 430 | 95.2 | 108.1 |
| 90 | 5 | 20/20 | 0 | 299 | 116.5 | 133.2 |
| 90 | 10 | 20/20 | 0 | 298 | 107.7 | 124.2 |
| 90 | 20 | 20/20 | 0 | 298 | 109.3 | 144.4 |
| 120 | 5 | 20/20 | 0 | 229 | 129.1 | 142.8 |
| 120 | 10 | 20/20 | 0 | 231 | 115.8 | 130.9 |
| 120 | 20 | 20/20 | 0 | 230 | 119.0 | 140.0 |

¹ Soma por romaneio, não contagem de locais únicos entre arquivos.

Os tempos medem apenas o gerador espacial, com aquecimento e repetições; não incluem leitura, comparação humana nem cálculo de trajetos. p95 empírico de poucas repetições não certifica desempenho em celular.

Menos grupos não significa menor percurso. Não há sequência veicular otimizada, caminhada pela malha ou estacionamento certificado nesta etapa.

## Inspeção local

- manifest.json: correspondência entre case-id e romaneio, hashes e identidade da malha.
- report.json: métricas por cenário, repetições, ambiente e hashes de código.
- details.json: semente, âncora, membros, pendências e compatibilidade das paradas humanas.
- case-*-r*.geojson: entregas e âncoras humanas/provisórias no passo de 10 m; não contém trajeto viário.

Os dados detalhados são privados. Abra os mapas apenas em ferramenta local; não envie os arquivos a um visualizador público.
