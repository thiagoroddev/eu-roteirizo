# Comparação espacial de âncoras

Execução: 2026-09-10T05-25-44-846Z. Estado: complete-spatial-evaluation.

20/20 romaneios; 5 referências humanas; 240/240 cenários; 117 verificações de outra rua (repetidas por raio/passo compatível).

| Raio (m) | Passo (m) | Casos sem pendência | Locais pendentes¹ | Grupos provisórios¹ | Maior mediana (ms) | Maior p95 (ms) |
|---:|---:|---:|---:|---:|---:|---:|
| 30 | 5 | 4/20 | 39 | 664 | 105.5 | 128.2 |
| 30 | 10 | 4/20 | 39 | 665 | 106.2 | 120.8 |
| 30 | 20 | 4/20 | 39 | 665 | 107.3 | 134.8 |
| 60 | 5 | 18/20 | 2 | 430 | 131.9 | 223.8 |
| 60 | 10 | 18/20 | 2 | 430 | 129.3 | 145.5 |
| 60 | 20 | 18/20 | 2 | 430 | 118.2 | 215.3 |
| 90 | 5 | 20/20 | 0 | 299 | 176.2 | 341.1 |
| 90 | 10 | 20/20 | 0 | 298 | 132.9 | 262.2 |
| 90 | 20 | 20/20 | 0 | 298 | 111.6 | 127.9 |
| 120 | 5 | 20/20 | 0 | 229 | 143.0 | 188.2 |
| 120 | 10 | 20/20 | 0 | 231 | 121.2 | 142.6 |
| 120 | 20 | 20/20 | 0 | 230 | 125.0 | 153.4 |

¹ Soma por romaneio, não contagem de locais únicos entre arquivos.

Os tempos medem apenas o gerador espacial, com aquecimento e repetições; não incluem leitura, comparação humana nem cálculo de trajetos. p95 empírico de poucas repetições não certifica desempenho em celular.

Menos grupos não significa menor percurso. Não há sequência veicular otimizada, caminhada pela malha ou estacionamento certificado nesta etapa.

## Inspeção local

- manifest.json: correspondência entre case-id e romaneio, hashes e identidade da malha.
- report.json: métricas por cenário, repetições, ambiente e hashes de código.
- details.json: semente, âncora, membros, pendências e compatibilidade das paradas humanas.
- case-*-r*.geojson: entregas e âncoras humanas/provisórias no passo de 10 m; não contém trajeto viário.

Os dados detalhados são privados. Abra os mapas apenas em ferramenta local; não envie os arquivos a um visualizador público.
