# TASK-BG-046 · Laboratorio: receitas de agrupamento inicial selecionaveis no card; primeira nova: hierarquico por proximidade, independente da ordem do romaneio

## Problema

O agrupamento do card (o mesmo em todas as receitas agrupadas) percorre as entregas pela ordem da
planilha (`importedSequence`). Cada uma entra no grupo ja existente de menor custo ou abre um grupo com a
ancora em frente a ela, e ninguem e realocado depois. Resultado: endereco preso a um grupo com a ancora
mais distante que a de outro grupo, e particoes diferentes para o mesmo romaneio em outra ordem.

Nao e requisito seguir ordem previa: o agrupamento so deve depender da geografia e dos limites do card. O
ponto de partida do veiculo influi na ordem de visita (receitas), nao no agrupamento.

## Medicao (04/10/26, A*, malha OSM real, script com o importador do laboratorio)

| Romaneio / limite de circuito | Atual (varia com a ordem) | Densidade + ancora + realocacao | Hierarquico (proposta) |
|---|---|---|---|
| 06-07, 400 m | 9 particoes em 9 ordens; 3,84 a 4,65 km; 20 a 22 paradas | 1 particao; 3,97 km; 19 paradas | 1 particao; 3,43 km; 20 paradas |
| 06-07, 220 m | 9 particoes; 2,69 a 2,94 km; 26 a 29 paradas | 1 particao; 2,69 km; 26 paradas | 1 particao; 2,53 km; 27 paradas |
| Teste, 400 m | 6 particoes; 0,75 a 1,15 km | 1 particao; 747 m | 1 particao; 747 m |

## Plano tecnico

Pedido do mantenedor na revisao do plano: o agrupamento inicial tem receitas proprias, escolhidas num card,
sem relacao com as receitas de ordem; o hierarquico e uma delas, e o card fica pronto para outras.

### Catalogo de receitas de agrupamento inicial

- `__utilidades-back-office__/routing-lab/grouping/strategies.ts` [NOVO]: contrato `GroupingStrategy`
  (`id`, `name`, `description`, `executar(cenario, provedor a pe, configuracao, orcamento)`) e o catalogo.
  Runner, card e dossie so conhecem o catalogo: uma receita nova entra registrando-se nele.
- `__utilidades-back-office__/routing-lab/grouping/constraints.ts` [NOVO]: o que toda receita reusa:
  limites do card (raio de busca desde a ancora, pacotes, distancia a pe desde a parada com trecho final,
  limite de circuito com trecho final pela politica de acesso), circuito por insercao mais barata a partir
  da ancora, motivos de exclusao, assinatura e validacao da particao, extremos fixados em paradas proprias.
- `__utilidades-back-office__/routing-lab/core/grouping.ts`: `GroupingConfig.strategy` vira o id da
  receita; valor antigo (`density`, `distance`, `manual`, `pre-routing`) ou desconhecido normaliza para o
  padrao.

### Receitas no catalogo

- `__utilidades-back-office__/routing-lab/grouping/hierarchical.ts` [NOVO] · "Hierarquico por proximidade"
  (padrao):
  1. Cada endereco comeca sozinho, com a ancora no ponto em frente a ele.
  2. Para cada par de grupos proximos (algum par de enderecos a ate 2x o raio de busca), calcula o grupo
     juntado: ancora no ponto em frente a um dos membros que minimiza o circuito (rede + trecho final).
  3. O par so e candidato se o grupo juntado respeita os limites do card.
  4. Junta o par de menor acrescimo de caminhada; repete ate nao haver par valido; a cada juncao so os
     pares do grupo novo sao recalculados.
  - Desempates pela coordenada, nunca pela ordem de importacao nem pelo id; ids `stop_g*` em ordem
    geometrica estavel.
- `__utilidades-back-office__/routing-lab/grouping/preRouting.ts` · "Sequencial pela ordem do romaneio
  (legado)": o guloso de hoje, para comparacao. `buildPreRoutingGroups` e `buildPreRoutingGroupsAsync`
  continuam como porta de entrada e despacham pela receita escolhida (a assincrona cede o laco e confere
  orcamento e cancelamento).

### Rodada, protocolo e dossie

- `__utilidades-back-office__/routing-lab/core/runner.ts`: o protocolo da rodada (`comparisonContext`)
  inclui a receita de agrupamento, para rodadas com agrupamentos diferentes nao serem comparadas como o
  mesmo protocolo.
- `__utilidades-back-office__/routing-lab/core/exportReport.ts`: "Modo de Agrupamento" pelo nome da receita
  do catalogo (sai o "Densidade Urbana", que o codigo nunca usou).

### Card

- `__utilidades-back-office__/routing-lab/browser/components/GroupingControls.tsx` e
  `__utilidades-back-office__/routing-lab/browser/labels.ts`: seletor "Receita de agrupamento inicial" com
  nome e descricao (ajuda) de cada receita do catalogo; desabilitado com o agrupamento desligado.

### Testes (TDD)

- `grouping/strategies.test.ts`: toda receita do catalogo respeita limites, extremos fixados e conservacao.
- `grouping/hierarchical.test.ts`: mesma particao em qualquer ordem; junta o par de menor acrescimo; ancora
  no melhor ponto.
- `grouping/preRouting.test.ts`: testes de hoje continuam com a receita legado.
- `browser/components/GroupingControls.test.tsx`: seletor lista o catalogo e grava a escolha.
- `core/runner.test.ts`: agrupa pela receita escolhida e registra no protocolo; valor antigo usa o padrao.
- `core/exportReport.test.ts`: dossie mostra a receita de agrupamento.

### Decisoes do Portao 1 (04/10/26, "aprovado")

- Entrega fixada como inicio/fim continua sozinha numa parada.
- Guloso atual mantido como receita "Sequencial pela ordem do romaneio (legado)", para comparacao.

## Riscos

- Com a receita padrao nova, toda rodada agrupada muda (paradas, caminhada, score, vencedores).
- Sessoes salvas com `density` (que era o guloso) abrem com a receita padrao nova; a legado continua
  selecionavel.
- Pode sair uma parada a mais que o guloso (06-07, 400 m: 20 contra 19 da densidade), com bem menos
  caminhada.
- Tempo em romaneio grande: medir com 150+ enderecos.

## Roteiro Sugerido de Validacao Manual (Usuario)

1. Rodar `06-07-2026.xlsx` e `romaneio-teste-9-paradas.xlsx` com os mesmos limites antes e depois:
   menos caminhada total e nenhum endereco claramente preso a ancora mais distante.
2. Reordenar as linhas da planilha e importar de novo: mesmas paradas com a receita hierarquica.
3. Trocar a receita no card para a legado: volta o agrupamento de hoje; o dossie mostra a receita usada.

## Decisoes tomadas

- O guloso foi movido sem mudanca de regra para `grouping/sequential.ts`; `grouping/preRouting.ts` virou a
  porta de entrada que despacha pela receita e devolve a configuracao com o id resolvido.
- Os ids das receitas e a lista de valores de antes do catalogo ficam em `core/grouping.ts`, para a
  normalizacao da configuracao nao depender do catalogo (evita import circular); o catalogo em
  `grouping/strategies.ts` reexporta os ids.
- Configuracao nova com valor de antes do catalogo (`density`, `distance`, `manual`, `pre-routing`) usa a
  receita padrao; o dossie de rodada salva com esses valores diz que ela foi agrupada pelo sequencial
  ("rodada anterior ao catalogo"), porque era o unico algoritmo.
- Ancora: entre os pontos em frente aos membros, o de menor circuito e, empatado (o circuito costuma ser o
  mesmo para qualquer membro como ancora), o de menor caminhada desde a parada: a ancora fica no centro.
- O protocolo de comparacao inclui a receita de agrupamento (`groupingStrategy` nos limites).
- Cancelamento e orcamento conferidos a cada avaliacao de grupo; a versao assincrona so cede o laco antes.

## O que nao foi feito, e por que

- Realocacao depois do hierarquico: medida, nao melhorou nada (fica para uma receita futura, se surgir).
- Entregas fixadas continuam em paradas proprias (decisao do Portao 1).

## Testes de descoberta

- Tres testes de `grouping/preRouting.test.ts` (cadeia proxima, circuito longo, bloco cancelado) usam
  provedores simulados que so respondem o circuito inteiro, porque testam o funcionamento interno do guloso:
  passaram a fixar a receita legado. A receita hierarquica tem os equivalentes no catalogo (limites,
  extremos, conservacao, cancelamento).
- `core/grouping.test.ts` e `core/runner.test.ts` usavam `strategy: "pre-routing"` para conferir que a
  configuracao e preservada: passaram a usar um id do catalogo, porque o valor antigo agora vira o padrao.
- `core/exportReport.test.ts` fixava o rotulo "Agrupamento Previo (Cluster-First)" para `pre-routing`: agora
  espera "Sequencial pela ordem do romaneio (legado) (rodada anterior ao catalogo)".

## Aprendizados

- Com a ancora num dos membros, o circuito minimo e o mesmo para qualquer membro; o que muda e a distancia
  ate o membro mais longe. Por isso o desempate pela caminhada desde a parada e o que centraliza a ancora.

## Desfecho e Validacao Real

- Vermelho registrado antes da implementacao (modulo do catalogo inexistente).
- Suite do laboratorio verde (549 testes).
- Codigo final rodado com a malha OSM real (A*), 6 ordens embaralhadas por romaneio:
  - romaneio de teste, 400 m: hierarquico 1 agrupamento, 4 paradas, 747 m; legado 3 agrupamentos, 981 a 1107 m.
  - 06-07 (52 enderecos), 400 m: hierarquico 1 agrupamento, 20 paradas, 3,43 km, 0,65 s; legado 6
    agrupamentos, 20 a 22 paradas, 3,84 a 4,50 km, 1,4 s. Com 220 m: 27 paradas e 2,53 km contra 2,69 a 3,22 km.
  - 208 enderecos (06-07 repetido com deslocamento): hierarquico 44 paradas, 11,7 km, 11 s; legado 53 a 54
    paradas, 17,4 km, 25 s.
- Gates pelo `task gates`: tipos, lint, testes e build.

