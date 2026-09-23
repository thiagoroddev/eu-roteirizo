# Comparação espacial de âncoras

Execução: 2026-09-14T10-14-47-182Z. Estado: complete-spatial-evaluation.

20/20 romaneios; 5 referências humanas; 240/240 cenários; 117 verificações de outra rua (repetidas por raio/passo compatível).

| Raio (m) | Passo (m) | Casos sem pendência | Locais pendentes¹ | Grupos provisórios¹ | Maior mediana (ms) | Maior p95 (ms) |
|---:|---:|---:|---:|---:|---:|---:|
| 30 | 5 | 4/20 | 39 | 664 | 124.5 | 157.8 |
| 30 | 10 | 4/20 | 39 | 665 | 107.9 | 115.8 |
| 30 | 20 | 4/20 | 39 | 665 | 109.3 | 119.6 |
| 60 | 5 | 18/20 | 2 | 430 | 118.4 | 127.4 |
| 60 | 10 | 18/20 | 2 | 430 | 105.3 | 135.9 |
| 60 | 20 | 18/20 | 2 | 430 | 101.3 | 108.2 |
| 90 | 5 | 20/20 | 0 | 299 | 117.6 | 142.6 |
| 90 | 10 | 20/20 | 0 | 298 | 115.4 | 129.0 |
| 90 | 20 | 20/20 | 0 | 298 | 110.4 | 118.6 |
| 120 | 5 | 20/20 | 0 | 229 | 140.1 | 159.6 |
| 120 | 10 | 20/20 | 0 | 231 | 122.8 | 143.2 |
| 120 | 20 | 20/20 | 0 | 230 | 123.8 | 139.9 |

¹ Soma por romaneio, não contagem de locais únicos entre arquivos.

Os tempos medem apenas o gerador espacial, com aquecimento e repetições; não incluem leitura, comparação humana nem cálculo de trajetos. p95 empírico de poucas repetições não certifica desempenho em celular.

Menos grupos não significa menor percurso. Não há sequência veicular otimizada, caminhada pela malha ou estacionamento certificado nesta etapa.

## Inspeção local

- [JSONs para importar no app](importaveis/LEIA-ME.md): 80 variantes no schema v1, com IDs separados; não são roteiros otimizados.
- manifest.json: correspondência entre case-id e romaneio, hashes e identidade da malha.
- report.json: métricas por cenário, repetições, ambiente e hashes de código.
- details.json: semente, âncora, membros, pendências e compatibilidade das paradas humanas.
- case-*-r*.geojson: entregas e âncoras humanas/provisórias no passo de 10 m; não contém trajeto viário.

Os dados detalhados são privados. Abra os mapas apenas em ferramenta local; não envie os arquivos a um visualizador público.
