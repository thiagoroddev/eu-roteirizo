# Evidências, divergências e hipóteses

## Fontes efetivamente examinadas

- Relatório solicitado: `docs-mentor/rascunhos/analises/2026-09-19--relatorio-metodologia-comparativo-spike-003.md`.
- Árvore atual: main em `ced73cd64af187fa0cde25896ac04f83cf8d67d9`.
- Ramo local consultado com `git show`, sem checkout: `wip/spike-003` em `77cbd3c34f7a53689b6c6bb8d94c16cdcf7fb77f`.
- Nesse ramo: `docs-mentor/tarefas/abertas/TASK-SPIKE-003.json` e `__utilidades-back-office__/auto-roteirizacao/fundamentalExperiment.ts`.
- Na main: `fundamentalExperiment.ts`, `experimentPaths.ts`, README do experimento, `src/utils/routing/{aStar,graph,suggestion}.ts`, infraestrutura de navegação, cache e build.
- Saídas privadas existentes: `roteiro-1-2026-09-12T20-53-48-880Z` e `roteiro-2-2026-09-12T12-19-56-778Z`, dentro de `.mentor-saidas/auto-fundamentals/`; leitura de summary e metadados dos reports. Não copiar corpus, coordenadas, nomes ou relatórios brutos para documentos versionados.

Nenhum benchmark foi reexecutado nesta análise. Não foram carregadas narrativas `--estudo-humano.md`. O relatório humano, os resultados históricos, a tarefa pausada e o código atual são fontes distintas.

## O que constitui a base aproveitável

O spike registrou enumeração dos 51 e 59 pontos normalizados como possíveis inícios, cruzada com três estratégias: 153 e 177 tentativas. Enumerar todos os inícios significa avaliar todos os inícios **da heurística**, não todas as permutações de atendimento. Não certifica ótimo global.

Há infraestrutura para corpus privado, snapshot de grafo, hashes, caminhos sem fallback reto no avaliador experimental, limites de trabalho, inspeção e exportação. O ramo do spike contém construção gulosa por distância viária, inserção e refinamento por realocação dentro de `orderCandidates`, além de seleção multi-início. A main contém uma versão diferente, com `individual`, `fixed-groups` e `revisable`; não presumir que a enumeração do spike já está disponível nela.

O ponto inicial do spike é o fundamental de uma entrega e precisa pertencer à primeira parada. Isso não implementa automaticamente origem externa, última entrega fixa nem destino externo. Esses contratos precisam ser novos e explícitos no laboratório.

O avaliador `experimentPaths.ts` usa `street`, `estimated-access` e `missing`; esse comportamento é uma referência melhor para benchmark que o fallback de `suggestionPath` da UI do produto. O laboratório deve desenhar a geometria efetivamente avaliada, sem pedir ao mapa que a recalcule com outra malha.

## Divergências materiais

| Tema | Evidência encontrada | Consequência para o planejamento |
|---|---|---|
| Validação | A tarefa no ramo está pausada, com `validacao: pendente`; os reports declaram `complete-within-model` e `pending-human-review`. | Tratar como base experimental tecnicamente exercitada, não algoritmo homologado ou tarefa encerrada. |
| Caso 1 | Summary final consultado: veículo 10.128,1 / 10.180,8 / 11.514,8 m; manual equivalente 9.852,1 m. O relatório solicitado mostra outros valores no app. | Separar métrica histórica do motor, métrica recalculada no app e observação humana. Não substituir uma pela outra. |
| Caso 2 | Summary consultado: veículo 12.123,3 / 12.207,8 / 13.391,6 m; manual equivalente 11.126,0 m. O relatório mostra 16,7 / 25,3 / 13,4 km e manual 13,1 km. | Os números não compõem uma única comparação controlada; origem, aproximação, malha e revisão precisam ser reconciliadas. |
| Versões | Ambos os reports registram `gitVersion` `5be4ca9...`, mas os hashes de `fundamentalExperiment.ts` diferem: `6e5ad823...` e `4843cbf6...`. | Commit sozinho não identifica código executado com alterações locais. Exigir hashes transitivos e manifesto da implementação. |
| Tempo | Caso 1 final consultado: 95,19 s totais e 91,66 s do motor; relatório menciona 132,1 s de uma rodada anterior. Caso 2: 230,53 s totais. | Registrar rodada e fase; `performance.now()` mede duração, não CPU consumida. |
| Falha unseeded | Achado histórico da tarefa descreve ausência de fusões no caso 1; o código mais recente do ramo já possui `unseededDefinitionsFrom` usando grupos descobertos, e a saída final do caso 1 possui 39 paradas. | Não aplicar automaticamente o diagnóstico de uma revisão anterior à revisão atual ou ao caso 2. Preservar regressão e reavaliar a causa. |

Não é necessário resolver todas as divergências históricas para construir a bancada, mas é necessário resolvê-las antes de rotular um novo adaptador como reprodução exata de determinada rodada.

## Conclusões do relatório que passam a hipóteses testáveis

1. **Pré-agrupamento obrigatório:** os dois casos e uma busca limitada não demonstram obrigatoriedade. Testar depois como estratégia; não torná-lo premissa estrutural.
2. **Âncora móvel indispensável:** pode melhorar alguns percursos, mas também aumentar caminhada ou vencer empate por ID técnico. É outro fator experimental, desligado no primeiro recorte individual.
3. **Custo de parada de 90 s ou 400 m:** são parâmetros candidatos, não medidas calibradas. Não são equivalentes sem velocidade de conversão explícita. 59 paradas a 60–120 s representam 59–118 minutos, não necessariamente 60–90. Evitar transformar estimativa operacional em evidência medida.
4. **Efeito no modo individual:** se todas as receitas atendem os mesmos N pontos em N paradas, `N × penalidadePorParada` é constante e não altera a ordem vencedora. Com âncoras fixas e acesso/serviço independentes da ordem, esses termos também são constantes. A interface deve informar isso.
5. **Quatro a seis extremos como início:** é uma heurística candidata. A direção das ruas pode favorecer ponto interior. Comparar seu custo e perda de qualidade contra enumeração completa; não substituir a referência exaustiva.
6. **TSP individual inviável:** muitas paradas podem ser operacionalmente indesejáveis, mas o estudo atual pretende exatamente medir esse modo. Não usar o agrupado humano como critério obrigatório de quantidade de paradas individuais.
7. **Aceite de ±10% de paradas / +15% de veículo:** são metas propostas para agrupamento, inadequadas como gate do laboratório ou como prova de correção individual. Uma tentativa pior continua sendo resultado válido para pesquisa.

## Reprodução histórica e novos ajustes

Na primeira fatia, localizar a revisão que corresponde aos hashes de cada rodada e conservar as entradas/snapshots. Se não for possível recuperar os bytes exatos, manter os resultados como histórico importado e nomear a implementação disponível pela revisão efetivamente encontrada. Não inventar equivalência nem bloquear todo o laboratório por falta de um arquivo histórico.

Caracterizar a variante individual, inclusive desempates, custos, orçamento, aproximações e início livre. Depois criar novas versões para: suporte a extremos fixos, objetivos editáveis, revisão de desempates, limites e instrumentação. Correções nunca sobrescrevem a referência conhecida.

## Achados relevantes ao escopo

- Desempenho: as rodadas existentes são suficientemente longas para exigir execução fora da thread da interface, cancelamento e retomada por tentativas.
- Correção: malha incompleta, projeção incorreta ou fallback não podem parecer economia. A* atual aplica penalidades de conversão/serviço e retorna metros físicos; menor custo interno não certifica menor distância física.
- Integridade: o esquema importável do produto não preserva toda a geometria e a configuração experimental. Reimportação no app pode produzir outro trajeto.
- Privacidade: corpus, snapshots vinculados a romaneios e resultados devem continuar privados e fora do bundle/Git. Não foi realizada auditoria de vulnerabilidades nesta análise.
- Gates: evidências antigas não validam código novo; nenhuma aprovação de gate é declarada neste planejamento.
