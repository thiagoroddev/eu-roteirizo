# Rascunhos

> Zona livre para ideias, analises, planos previos e prototipos.
> Rascunho nao e tarefa: nao tem gate, nao tem criterio de aceite e nao conta no ciclo.

Cada rascunho mora na pasta do seu tipo, com o nome `<AAAA-MM-DD>--<slug>.md`. Rascunho de varios
arquivos vira subpasta dentro da pasta do tipo. O `doctor` avisa o que ficar solto aqui na raiz.

| Pasta | O que mora ali |
|---|---|
| `analises/` | investigacao, diagnostico, comparativo, levantamento, experimento e medicao |
| `planejamentos/` | plano previo de epico ou tarefa, em ondas; plano de varios arquivos vira subpasta |
| `ideias/` | ideia em exploracao, ainda sem analise nem plano |
| `decisoes/` | decisao do mantenedor registrada antes de virar ADR ou requisito |
| `design/` | telas, fluxos, diagramas e prototipos |
| `negocio/` | comercial, concorrencia, monetizacao e custo |
| `mentor/` | o proprio processo e o mentor-agent |
| `anexos/` | dados e arquivos de apoio que nao sao texto (JSON, planilha, imagem) |
| `outros/` | so quando nenhuma das acima serve |

`mentor anotar --sobre projeto --tipo <pasta> "..."` cria o rascunho na pasta certa (sem `--tipo`, em `ideias/`).

**Destinos possiveis para um rascunho**, escritos na secao Destino dele:
1. **Requisito (`RF`, `RN`, `RNF`)**: quando a ideia vira o que o produto faz.
2. **ADR**: quando e uma decisao arquitetural cara de reverter.
3. **Tarefa**: quando vira trabalho acionavel e bem resolvido.
4. **Descartado**: com uma linha justificando o descarte. O arquivo fica.
