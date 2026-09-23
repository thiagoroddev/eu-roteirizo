# Comparação espacial de âncoras

Execução: 2026-09-14T10-09-50-837Z. Estado: complete-spatial-evaluation.

20/20 romaneios; 5 referências humanas; 240/240 cenários; 117 verificações de outra rua (repetidas por raio/passo compatível).

| Raio (m) | Passo (m) | Casos sem pendência | Locais pendentes¹ | Grupos provisórios¹ | Maior mediana (ms) | Maior p95 (ms) |
|---:|---:|---:|---:|---:|---:|---:|
| 30 | 5 | 4/20 | 39 | 664 | 120.3 | 132.3 |
| 30 | 10 | 4/20 | 39 | 665 | 113.0 | 132.0 |
| 30 | 20 | 4/20 | 39 | 665 | 113.7 | 168.6 |
| 60 | 5 | 18/20 | 2 | 430 | 110.6 | 120.6 |
| 60 | 10 | 18/20 | 2 | 430 | 104.6 | 132.5 |
| 60 | 20 | 18/20 | 2 | 430 | 97.9 | 114.9 |
| 90 | 5 | 20/20 | 0 | 299 | 130.9 | 150.2 |
| 90 | 10 | 20/20 | 0 | 298 | 109.5 | 222.2 |
| 90 | 20 | 20/20 | 0 | 298 | 109.2 | 141.3 |
| 120 | 5 | 20/20 | 0 | 229 | 131.6 | 159.7 |
| 120 | 10 | 20/20 | 0 | 231 | 131.0 | 137.6 |
| 120 | 20 | 20/20 | 0 | 230 | 129.5 | 132.8 |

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
