---
name: avaliacao-algoritmos-de-rota
description: Use ao modificar ou comparar busca de caminhos, estruturas de dados de roteamento, heurísticas, penalidades, map matching ou fixtures de avaliação dos algoritmos de rota.
---

# Habilidade · Avaliação de algoritmos de rota

## Quando usar

Carregue junto com `roteirizacao-geoespacial` para mudanças em `aStar`, `graph`, `routePath`, `autoRouteAnchors`, `minHeap`, testes específicos desses módulos e fixtures de avaliação. Não se aplica a toda alteração de interface ou fluxo que apenas exiba rotas.

## Antes de comparar

- Declare qual propriedade mudou: validade do caminho, custo da busca, distância física, qualidade operacional, memória ou tempo.
- Compare versões no mesmo grafo, com os mesmos pontos de origem/destino, restrições e parâmetros. Fixtures devem ser pequenas, versionadas e determinísticas; não use rede ou dados mutáveis como oráculo.
- Para correção em grafos pequenos, prefira um oráculo simples e independente (por exemplo, enumeração limitada de caminhos ou Dijkstra sem heurística) com as mesmas restrições e o mesmo estado de busca quando conversões dependem do caminho percorrido. Compare custo/validade sem copiar a implementação que está sendo testada.
- Preserve a distinção entre custo de busca e distância física: penalidades por conversão, via de serviço ou acesso veicular podem afetar a escolha, enquanto a distância retornada mede os segmentos percorridos.

## Propriedades a aferir

- **Corretude:** caminho começa e termina nos nós pedidos; cada transição existe e respeita mão única e restrições; ausência de caminho é representada de forma consistente.
- **Qualidade:** custo e distância são comparados separadamente quando não são a mesma métrica. Registre por que um caminho mais longo fisicamente pode ser preferido por penalidades ou regras de domínio.
- **Desempenho:** use as mesmas instâncias e condições; meça tamanho do grafo e contadores relevantes (estados expandidos, operações de fila) antes de atribuir ganho a uma otimização. Tempo isolado de uma execução pequena não demonstra melhoria.
- **Estabilidade:** cubra empates, entradas inexistentes, origem igual ao destino, grafo desconexo, rotas direcionadas e casos com restrições de conversão. Inclua casos adversariais para heurísticas e descarte preguiçoso de entradas antigas da fila.

## Método de avaliação

1. Mantenha uma fixture de referência que torne a propriedade observável e um caso negativo que falhe se a restrição for removida.
2. Execute implementação atual e candidata sobre o mesmo conjunto de casos. Primeiro compare validade e custo; depois qualidade e desempenho.
3. Se o resultado divergir, inspecione o caminho e as transições antes de concluir que a divergência é regressão ou melhoria.
4. Relate instâncias, métrica, unidade, baseline e limite da amostra. Separe resultado medido de hipótese sobre dados reais.
5. Otimize somente quando houver gargalo demonstrado; preserve legibilidade e uma prova discriminatória da invariável que motivou a mudança.
