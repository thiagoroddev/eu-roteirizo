# TASK-BG-103 · Mostrar ruas que voltam e paradas que o tracado cruza sem parar

## Plano

Pedido original: "autorizado". Vale a onda 1. A onda 2 (o que a busca ainda tinha na memoria ao parar) e a onda 3 (um movimento novo que insere a parada cruzada) ficam de fora.

Problema canonico: auditoria da solucao de roteirizacao (solution audit).

A busca de ancoras nao escolhe o proximo passo. Ela compara rotas inteiras e, nesta rodada, parou nas 200 mil avaliacoes. A leitura mede a rota pronta. Nao grava as 200 mil avaliacoes e nao muda custo, ranking, selecao, agrupamento nem motor.

O que muda:

- `__utilidades-back-office__/routing-lab/core/routeReading.ts`: leitura pura. Continuacao e a rua no trecho seguinte. Retorno e a rua que some e volta. Passagem e parada ainda nao atendida cuja porta fica a ate o limite a pe da receita (60 m nesta receita, escrito na secao) ou cuja ancora fica a ate 15 m. O delta e so o tempo de veiculo de antecipar essa parada, na matriz dirigida. Caminhada, atendimento e os 30 s da parada nao entram de novo. Sem dois vertices na polilinha, a geometria e ausente e nenhuma passagem e inventada.
- `__utilidades-back-office__/routing-lab/core/routeReading.test.ts`: retorno, passagem com delta negativo, delta positivo, geometria ausente e dossie.
- `__utilidades-back-office__/routing-lab/browser/components/RouteReadingPanel.test.tsx`: o painel com retorno, delta e os estados vazios.
- `__utilidades-back-office__/routing-lab/algorithms/operatorRouteAnchors.ts`: devolve a consulta da matriz ja calculada. A busca fica como esta.
- `__utilidades-back-office__/routing-lab/core/recipe.ts` e `core/registry.ts`: a receita de ancoras repassa `travelSeconds`. A funcao nao e gravada na tentativa.
- `__utilidades-back-office__/routing-lab/core/manifest.ts`: a tentativa guarda `routeReading`.
- `__utilidades-back-office__/routing-lab/core/runner.ts`: monta a leitura depois que os trechos existem.
- `__utilidades-back-office__/routing-lab/core/exportReport.ts`: a secao `## Leitura da rota` entra antes da secao 5. A secao 5 reconstruida avisa que nao e a busca. Os titulos `## 5.` e `## 6.` nao mudam de numero.
- `__utilidades-back-office__/routing-lab/browser/components/RouteReadingPanel.tsx` e `browser/LaboratoryPage.tsx`: o painel fica embaixo da sequencia, com o botao de copiar o mesmo Markdown do dossie.

Criterios: rua que segue conta como continuacao e rua que volta como retorno; parada perto da polilinha sai com o delta e a longe nao sai; sem polilinha a leitura diz que nao houve geometria; o dossie traz a leitura e o aviso da secao 5.

## Decisoes tomadas

A porta e o pino (`delivery.coordinate`), nao a projecao na via. A ancora usa 15 m, constante no codigo, e os dois limites aparecem na secao.

O delta de uma parada que ja existe e a diferenca de tempo de veiculo entre coloca-la neste trecho e tira-la de onde ela esta. Rota aberta, sem partida ou sem chegada, vale 0. Par sem caminho na matriz vale `sem matriz`. Rodada antiga, salva sem a funcao, tambem sai `sem matriz`: as ruas e as passagens ainda sao medidas pela polilinha gravada nos trechos.

Trecho sem polilinha (`null` em rodada incompleta) conta como geometria ausente. A leitura nao pode derrubar a tentativa: um trecho sem caminho na malha ja vira falha da receita, e a leitura quebrava esse caminho ao ler `length` de nulo.

## O que nao foi feito, e por que

A onda 2 e a onda 3 continuam paradas. A busca nao passou a registrar o movimento rejeitado, e nao ha movimento novo que insira a parada cruzada.

A rodada `run_2026-12-02T23-14-09-936Z` nao foi reexecutada aqui. O trecho 21 para 22 so lista as paradas reais quando essa rota for aberta de novo neste build.

## Testes de descoberta

O teste de passagem esperava a parada seguinte como ultimo ponto da rota. Com outra parada depois, o delta usa tambem a ligacao que a antecipacao desfaz. O caso ficou explicito na tabela de tempos.

`runner.test.ts` mostrou que a leitura rodava antes da falha de trecho sem caminho e substituia a mensagem da receita por um erro de `length`. A leitura agora aceita polilinha ausente.

A primeira rodada real devolveu ruas que voltam e nenhuma passagem. O trecho da parada aponta para a primeira entrega, e a leitura procurava o id da parada, entao descartava todos os trechos. A passagem passa a resolver a entrega para a parada. A tela recalcula a geometria da tentativa salva e so reaproveita o delta guardado. Lista vazia diz a quantos metros ficou a porta mais proxima.

## Aprendizados

A matriz de ancoras morre no fim de `runOperatorRouteAnchors`. Por isso a receita devolve a consulta, e o runner grava so o resultado pequeno, depois que a polilinha existe. Reavaliar a formula espalha a tentativa e conserva essa leitura.

O teto de 200 mil avaliacoes nao marca a tentativa como orcamento esgotado. O painel, que so aparece em tentativa concluida, continua visivel nessa rodada. A linha "Limite de N avaliacoes" entra na leitura porque a receita ja a escreve.

## Roteiro Sugerido de Validacao Manual (Usuario)

```bash
npm --prefix /run/media/thiagorod/HD-Ubuntu/repo-meus-ubuntu/eu-roteirizo-wt/task-bg-103 run dev:lab
```

Abra a rodada das ancoras que ja esta salva. Embaixo da sequencia, a secao Leitura da rota deve listar as ruas que voltam e, no trecho 22, as paradas que a polilinha realmente cruza. Nessa rodada antiga o delta sai `sem matriz`. Rode a receita de novo para o delta aparecer: negativo e antecipar mais barato para o veiculo; positivo e o tracado cruzar um lugar caro na malha dirigida. O botao Copiar leitura e o dossie completo trazem o mesmo texto, inclusive o aviso de que a secao 5 e reconstruida.

## Desfecho e Validacao Real

Os testes da leitura, do painel, do dossie e do runner passaram neste worktree. O caso sem geometria nao inventa passagem. O caso da passagem separa a parada a cerca de 10 m, com delta -160 s, da parada a cerca de 200 m, que fica de fora. O delta positivo de +60 s ficou no outro caso. O texto da secao diz que antecipar mexe so no tempo de veiculo.

`tsc -b` nao acusou erro nos arquivos desta tarefa. Continua um erro antigo, fora deste escopo, em `rustAnchorSearch.ts` (Uint8Array nao cabe em ArrayBuffer). Nao foi mexido.

O operador rodou a receita no laboratorio e colou a leitura. A primeira lista de passagem saiu vazia por um desencontro de id e foi corrigida. Na rodada de Copacabana, as passagens ficaram com delta zero ou positivo; o grupo das seis ancoras do trecho 22 deu 0 s e o do trecho 23 deu +233 s. Numa segunda rodada, em Ipanema, a busca parou de novo nas 200 mil avaliacoes; so a Rua Maria Quiteria, 20, cruzou a ancora, com delta 0 s, e nenhum trecho cobriu duas ancoras.

A rodada colada no chat confirmou os retornos de rua e uma lista de passagem vazia. Essa lista estava cega: o trecho guarda a primeira entrega da parada, e a leitura exigia o id da parada. O teste novo cobre esse desencontro. A geometria da rodada ja salva e recalculada ao abrir; o delta guardado so volta se a mesma parada no mesmo trecho reaparecer.

A leitura seguinte, ja com passagem, nao teve delta negativo. Nos cruzamentos de verdade o delta de uma parada ficou em cerca de 0 s. A busca local ja move uma parada e um bloco seguido de 2 ou 3; nao junta ancoras cobertas pelo traço e espalhadas mais adiante. A secao Grupo na primeira passagem mede esse conjunto, na ordem do traçado, sem mudar a rota. Uma parada pode dar 0 s e o grupo ainda economizar, porque a volta some so quando todas saem.

```json mentor:memoria
{
  "resultado": "A rota pronta ganhou leitura de rua que volta e de passagem sem parar, na tela e no dossie, com o delta de veiculo quando a receita de ancoras entrega a matriz.",
  "aprendizados": [
    "A matriz morre no fim da receita; a tentativa guarda a leitura, nao a funcao.",
    "Trecho sem polilinha tem de ser geometria ausente, senao a leitura apaga a falha de trecho sem caminho.",
    "O trecho entre paradas aponta para a primeira entrega, nao para o id da parada."
  ],
  "limites_conhecidos": [
    "Rodada ja salva mede rua e passagem, e o delta sai sem matriz ate uma rodada nova.",
    "A onda 2 e a onda 3 nao foram feitas: a busca nao mudou."
  ]
}
```
