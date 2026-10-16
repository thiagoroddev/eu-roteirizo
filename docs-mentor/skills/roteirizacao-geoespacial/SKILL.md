---
name: roteirizacao-geoespacial
description: Use ao planejar ou revisar mudanças em coordenadas, geometria, dados OSM, grafo viário, restrições de tráfego, correspondência com a malha e construção de rotas de veículos ou pedestres.
---

# Habilidade · Roteirização geoespacial

## Quando usar

Carregue ao alterar módulos de `src/utils/routing/`, serviços diretamente ligados à malha ou rota e seus testes. A habilidade cobre o significado geográfico e de domínio dos dados. Para mudanças em `aStar`, no grafo de busca, em estruturas de prioridade ou em fixtures de comparação entre algoritmos, carregue também `avaliacao-algoritmos-de-rota`.

Não se aplica a uma tela que apenas mostra, edita ou lista rotas sem alterar geometria, grafo, cálculo ou integração de dados geográficos.

## Contratos que precisam permanecer coerentes

- O tipo interno `LatLng` usa `lat` e `lng` em graus decimais. A geometria OSM chega como `lat` e `lon`; a fronteira de construção do grafo converte `lon` para `lng`. Confira ordem dos eixos e unidades em cada integração.
- `haversine` calcula distância esférica em metros. O peso da aresta e a heurística de A* usam essa unidade; não misture graus, quilômetros e metros.
- A malha viária é dirigida. Mão única é representada pela ausência da aresta no sentido proibido; restrições de conversão OSM limitam transições entre arestas. Preserve essa semântica ao transformar ou derivar o grafo.
- A rota de veículo respeita direções e restrições. A malha de pedestres tem regras distintas. Confirme qual grafo é usado por cada perna, circuito e fallback.
- Uma distância retornada deve ser distinguida do custo interno usado para escolher o caminho. Penalidades de busca podem influenciar a escolha sem fazer parte da distância física apresentada.

## Roteiro de análise

1. Siga os dados desde a origem geográfica até o consumidor: normalização de coordenadas, grafo, busca/correspondência, composição das pernas e apresentação da geometria.
2. Verifique se cada transformação preserva identidade dos nós, direção das arestas, restrições OSM, modalidade (veículo ou pedestre) e unidade de distância.
3. Considere dados incompletos ou inconsistentes: geometria ausente, nó sem coordenada, extremidade fora da malha, rota inalcançável, segmentos duplicados e fallback em linha reta. A saída deve deixar claro quando não representa percurso por ruas.
4. Ao alterar geometria, confira continuidade e junções entre pernas, incluindo pontos inicial/final e circuitos de caminhada.
5. Use fixtures e testes locais determinísticos. Não dependa de consultas OSM/rede para provar regras geométricas ou de grafo.

## Perguntas de revisão

- As coordenadas mantêm o eixo e a unidade esperados de ponta a ponta?
- Mão única e restrições de conversão continuam impedindo movimentos proibidos sem bloquear os permitidos?
- O cálculo distingue distância física, custo de busca e aproximação em linha reta?
- Veículo e pedestre seguem a malha e as regras adequadas?
- Os casos sem caminho ou com dados incompletos têm resultado explícito e seguro?
- Os testes cobrem uma geometria pequena e determinística que demonstra a propriedade alterada?
