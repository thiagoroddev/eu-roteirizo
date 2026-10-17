# TASK-BG-085 · Laboratório: avaliar a sequência de paradas no A* por tempo mantendo a direção de chegada entre pernas; hoje cada perna começa sem aresta anterior e a conversão ou restrição na saída de uma parada pode sumir ou ser mal cobrada; afeta a receita Âncoras na Rota do Operador (ideia no registro docs-mentor/rascunhos/planejamentos/2026-10-15--registro-task-bg-081/README.md)

<!-- mentor:plano:inicio -->

## Plano (16/10/26, aprovado pelo mantenedor: "autorizado")

**O defeito.** No motor "A* por tempo", cada trecho entre duas paradas é calculado sozinho e começa sem saber de onde o veículo chegou (`fromNode: null`). Isso tem três efeitos:
- **Retorno de graça:** sair de uma parada no sentido contrário ao da chegada não paga o retorno.
- **Restrição ignorada:** quando a parada cai num cruzamento, uma conversão proibida pelo OSM ali passa a ser permitida, e o custo da conversão também some.
- **Chegada pior pelo futuro:** cada trecho escolhe a chegada mais barata para si, mesmo que ela deixe o trecho seguinte bem mais caro.

O caso afeta a receita "Âncoras na Rota do Operador" e a referência humana, que no motor A* por tempo são avaliadas trecho a trecho.

**Proposta.** Avaliar a sequência inteira de uma vez, guardando em cada parada o melhor custo para cada direção de chegada, por programação dinâmica sobre o estado de chegada. O trecho seguinte parte de todas essas chegadas e, no fim, vence o menor total. É o problema canônico de rota mais rápida com custo de conversão entre pontos intermediários. A busca atual já guarda o estado necessário (nó, nó anterior, semáforo, restrição em andamento). Falta ela partir de vários estados e devolver várias chegadas.

**O que muda (7 arquivos, tamanho G pela ADR-012):**
1. **`providers/timeAwareAStar.ts`:** a busca aceita várias partidas e devolve todas as chegadas. A função nova `timeAwareSequence` avalia a sequência e reconstitui o caminho de cada trecho.
2. **`providers/timeAwareRoadProvider.ts`:** o método novo `findSequence(pontos)` liga todos os pontos a uma cópia só da malha e chama a função acima. Ponto fora da malha devolve `null` e o avaliador volta aos pares. A evidência mostra `osm-graph-time-astar-sequence`.
3. **`providers/localRoadProvider.ts`:** o contrato do provedor ganha `findSequence` como opcional. Local A* e Valhalla seguem por pares.
4. **`core/evaluateGrouped.ts`:** usa a sequência quando o provedor tem. Isso cobre as receitas agrupadas e a referência humana, que usa o mesmo avaliador.
5. **Testes em malhas sintéticas (ADR-013):**
   - o retorno na saída da parada é cobrado;
   - a restrição no cruzamento da parada é respeitada;
   - a chegada mais cara vence quando o total fica menor;
   - a soma dos trechos é igual ao total, sem conversão sumida nem contada duas vezes;
   - o avaliador volta aos pares quando o provedor não tem `findSequence`.

**Fica de fora, de propósito:**
- **Escolha da ordem pelas receitas:** elas continuam decidindo a ordem pela matriz de pares. Fazer a matriz conhecer a direção de chegada são as ondas 4 e 5 do plano, porque mexe em todas as receitas. Consequência: o tempo avaliado pode divergir do custo interno da receita. Isso é esperado e fica explícito.
- **Modo individual:** avalia pela matriz. Os rankings são separados por modalidade, então a régua não se mistura.

**Escolha de comportamento.** Na saída de uma parada vale a mesma regra do meio da rota: o retorno custa 20 s mais a proteção de busca contra curvas fechadas, então a busca prefere dar a volta no quarteirão quando for razoável. A parada não vira um ponto onde se pode virar de graça.

**Riscos:**
- A busca explora mais a malha para achar todas as chegadas. Isso é limitado pelo número de ruas que chegam a cada nó, e eu meço o tempo nos romaneios A-E.
- Rodadas antigas do A* por tempo deixam de ser comparáveis. Registro a data de corte.

**Avaliação:** esforço M para você e G para mim. Complexidade alta, com a profundidade de raciocínio como dimensão dominante. Perfil avançado, effort alto.

**Validação:** gates com o Node 25 e o Python do OR-Tools. Roteiro manual sugerido, sem bloquear o fechamento: no laboratório, com o A* por tempo e a receita das âncoras num romaneio A-E, ver no dossiê os retornos e as conversões na saída das paradas aparecerem no trecho seguinte.

<!-- mentor:plano:fim -->

## Acréscimo na validação manual (16/10/26, aprovado pelo mantenedor: "sim")

Na validação, o mantenedor mostrou um romaneio com o trecho de veículo 7→8 tracejado: sem caminho na malha em cache (855 nós), com a estimativa urbana. O defeito do trecho é anterior a esta tarefa e virou tarefa própria. Mas ele revelou um problema da implementação: `findSequence` devolvia `null` para a rota inteira quando um trecho não tinha caminho, e o avaliador voltava aos pares em todos os trechos. Num romaneio assim, a avaliação contínua não rodava.

- `timeAwareSequence`: trecho sem caminho volta sem caminho e só ele; a sequência fecha a cadeia anterior e recomeça na parada seguinte sem direção de chegada.
- `findSequence`: esse trecho vai sozinho por `findRoute` (estimativa urbana, quando ligada); os outros seguem a sequência.
- Testes: trecho desligado no meio, no motor e no provedor.

## Decisoes tomadas
- **Programação dinâmica por camadas sobre o estado de chegada** (`timeAwareSequence`): cada parada guarda a melhor chegada por rua de chegada (nó anterior e restrição em andamento); o trecho seguinte parte de todas, com o custo acumulado, e no fim vence o menor total. A busca de um trecho segue depois da primeira chegada até cada rua que entra na parada ter chegado.
- **A busca virou `searchFrom`** (várias partidas, modo de todas as chegadas); `timeAwareAStar` e `timeAwareOneToMany` continuam com o mesmo comportamento (os 15 testes antigos do motor passaram sem mudança). A montagem de parcelas e eventos virou `summarize`, compartilhada.
- **Saída da parada com as regras do meio da rota:** retorno custa `uTurnSeconds` mais a proteção de busca de 1.500 m, então a busca dá a volta na quadra quando há caminho razoável.
- **Avaliador:** `evaluateGroupedSolution` pede `findSequence` com todos os pontos de uma vez; sem o método ou com resposta `null`, volta a `findRoute` por pares. A referência humana usa o mesmo avaliador.
- **Primeiro trecho da rota:** parte sem direção (o veículo sai de onde estava), como antes.
- **Chave de chegada com o estado inteiro** (nó anterior, restrição em andamento e semáforo), achado da revisão: sem o semáforo, uma chegada pela mesma rua com outro estado de semáforo era descartada.

## O que nao foi feito, e por que
- As receitas continuam escolhendo a ordem pela matriz de pares (ondas 4 e 5 do plano v2); o tempo avaliado pode divergir do custo interno da receita.
- O modo individual avalia pela matriz (`evaluateRoute`); os rankings são separados por modalidade.
- Local A* e Valhalla seguem por pares; o Valhalla resolve pontos intermediários nativamente e pode ganhar `findSequence` numa tarefa própria.

## Testes de descoberta
- Paradas repetidas em seguida (trecho vazio) e ponta fora da malha (`null`): teste próprio.
- A chegada mais cara só aparece se a busca não parar na primeira chegada: o caso da quadra em mão única cobre isso.

## Aprendizados
- `findSequence` é opcional no contrato do provedor: um motor novo que o implemente entra na avaliação contínua sem mudar o avaliador.
- Na grade sintética de 1.600 nós com 20 paradas, a sequência levou 188 ms contra 173 ms (depois do achado da revisão) dos trechos isolados; o custo de busca subiu cerca de 1% (conversões na saída das paradas, antes de graça).
- Rodadas do A* por tempo anteriores a 16/10/26 não se comparam com as novas.

## Roteiro Sugerido de Validacao Manual (Usuario)
**Pronto para testar (sugestão, sem bloqueio):**
1. No laboratório, escolha o motor "A* por tempo" e um romaneio A-E, e rode a receita "Âncoras na Rota do Operador".
2. No dossiê ou em "Ver Trecho", procure trechos que começam com um retorno ou uma conversão na posição da parada: antes eles saíam de graça.
3. Compare o tempo veicular com uma rodada antiga do mesmo romaneio: deve ficar igual ou maior, nunca menor.
4. Ponto de atenção: o custo que a receita mostra para si (pares) pode divergir do tempo avaliado no card.

## Desfecho e Validacao Real
Validação manual: aprovada pelo mantenedor em 16/10/26. No card, com o A* por tempo, "Âncoras na Rota do Operador" passou a mostrar 1 retorno (27 s = 20 s do retorno + 7,5 s da conversão de 180°) na saída de uma parada; as receitas do modo individual seguiram com 0 retornos, como previsto.

- Testes novos:
  - `timeAwareAStar.test.ts`: 6 casos da sequência: igual aos pares sem conversão; retorno pago na saída; restrição no cruzamento da parada; chegada mais cara vence pelo trecho seguinte; conciliação em 6 grades sorteadas; paradas repetidas e ponta fora da malha.
  - `timeAwareRoadProvider.test.ts`: 3 casos com pontos no meio da quadra.
  - `evaluateGrouped.test.ts`: 2 casos (usa a sequência; volta aos pares).
- Cada teste compara com o trecho isolado, que mostra o defeito (zero retornos, caminho proibido `[2, 3]`).
- Medição: grade de 1.600 nós e 20 paradas, 180 ms na sequência contra 169 ms nos pares.
- Gates (`task gates` com o Node 25.9.0, o do CI, e `ROUTING_LAB_PYTHON`, 16/10/26): tipos, lint, testes (2.196) e build aprovados.

**Varredura do §6 do núcleo:** nada encontrado. A busca a mais é limitada pelas ruas que entram em cada parada; sem dado pessoal, sem rede.

```json mentor:memoria
{
  "resultado": "No motor A* por tempo, a avaliacao agrupada e a da referencia humana passam a calcular a sequencia inteira: cada trecho parte de como o veiculo chegou a parada anterior (retorno pago, restricao do cruzamento respeitada) e a chegada a cada parada e escolhida pelo total, por programacao dinamica sobre o estado de chegada.",
  "aprendizados": [
    "Trecho calculado sozinho comeca com fromNode null: a primeira conversao sai de graca e a restricao do cruzamento onde a parada cai some.",
    "Para a chegada alternativa vencer pelo futuro, a busca do trecho precisa seguir depois da primeira chegada ate cada rua de chegada; parar na primeira e o guloso.",
    "findSequence opcional no provedor: o avaliador cai nos pares quando o motor nao oferece ou devolve null."
  ],
  "limites_conhecidos": [
    "Receitas escolhem a ordem pela matriz de pares; o tempo avaliado pode divergir do custo interno delas.",
    "Modo individual, Local A* e Valhalla seguem por pares.",
    "Rodadas do A* por tempo anteriores a 16/10/26 nao se comparam com as novas."
  ]
}
```
