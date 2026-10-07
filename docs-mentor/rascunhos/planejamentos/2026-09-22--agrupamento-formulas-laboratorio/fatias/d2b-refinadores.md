# D2b — Refinadores dirigidos e composições

Tipo RF; Strict; esforço humano M / IA G. Depende de D2a. CA08, CA10, CA12, CA18, CA23.

## Resultado

Novas versões 2-opt dirigido, relocate/Or-opt 1 e composição inspirada na SPIKE operam sobre paradas, usando o objetivo e sem modificar membros de grupos nesta entrega.

Revisão pedestre: `../09-caminhada-obrigatoria-e-adaptacao.md`. Consumir composição C3; preservar caminhada completa e registrar prova de invariância ao excluí-la do delta de permutações. Não generalizar invariância para futuros movimentos de membro/âncora ou custos por horário: esses exigem reavaliação e invalidação de cache antes de aceitar. Testar custo final contendo caminhada mesmo quando a parcela constante não altera a ordem.

## Arquivos

- [novo] `algorithms/stopRefiners.ts` e teste: refinamentos e composição.
- `core/registry.ts` e teste: novas variantes e capacidades.
- `core/trace.ts` e teste: eventos reais de propostas aceitas e origem da explicação.

## Sequência

Ler `../08-receitas-formulas-e-avaliacao.md`. “Objetivo” nesta fatia é a fórmula própria da receita; construção e refinamento usam o mesmo snapshot. “Avaliação comum” no cálculo do delta abaixo significa o mesmo avaliador de objetivo local, não a régua comparativa da rodada. Trace identifica fórmula/revisão de busca; alterar a avaliação comparativa não reescreve decisões.

1. Receber solução inicial completa dos construtores. Preservar uma incumbente válida antes de explorar candidatos.
2. Em 2-opt dirigido, reavaliar também arcos internos invertidos, não apenas as bordas. Reutilizar avaliação comum para garantir equivalência do delta com score total.
3. Relocate move uma parada inteira; não move membros entre grupos. Preservar extremos fixos/externos e retorno conforme contrato.
4. Aceitar somente melhora válida segundo objetivo, com tolerância numérica documentada e desempate estável; orçamento encerra com a última solução completa.
5. Composição multi-start/inserção/refino registra orçamento total e inícios efetivamente tentados. Não apresentar várias buscas como custo equivalente a uma única tentativa.
6. Manter referência SPIKE histórica intocada; nova versão adaptada identifica diferenças. Todas as novas geradoras funcionam sem referência humana.
7. Trace guarda decisões efetivamente capturadas e limites de truncamento. Explicação reconstruída depois não é apresentada como caminho mental observado do algoritmo.

## Aceites

- `stopRefiners.test.ts > refinamento usa objetivo local sem herdar pesos de outra receita ou da comparação`.

- `stopRefiners.test.ts > 2-opt em matriz assimétrica reavalia arcos invertidos`.
- `stopRefiners.test.ts > não aceita melhora aparente que viola extremo ou cobertura`.
- `stopRefiners.test.ts > interrupção por operações mantém última incumbente completa`.
- `stopRefiners.test.ts > partição fixa conserva membros e custos internos`.
- `trace.test.ts > diferencia eventos observados e reconstrução da solução final`.

Manual: comparar antes/depois em fixture dirigida com proposta benéfica e outra enganosa. Verificar no trace objetivo e proposta aceita; não alegar decisões não registradas.

Risco: regressão dos experimentos antigos mitigada por variantes explícitas e testes de registro. Sem dependências novas. Proporcionalidade: arquivo novo concentra refinamento sobre o novo domínio sem duplicar importação/avaliação. Reversão desabilita variantes novas mantendo leitura das tentativas.
