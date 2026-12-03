# TASK-BG-105 · Desligar o enquadramento automatico do mapa ao criar, apagar ou selecionar parada

## Resumo da correcao

O `fitBounds` do `RouteMap` rodava de novo sempre que o conjunto de marcadores mudava. Criar ou apagar uma parada reenquadrava a rota e quebrava o traçado. O `GestureRouteOverlay` ainda forcava o zoom 16 ao montar.

A camera agora nasce com centro no Rio e zoom padrao, para o Leaflet ter vista. Enquadra o conjunto uma vez, na instancia que permanece. Criar, apagar, selecionar, expandir ou editar nao chama `fitBounds` outra vez. O traçado nao ajusta o zoom.

O laboratorio ficou de fora. Pinch e os botoes de zoom continuam.

## Aprendizados ou armadilhas

A correcao foi escrita na pasta de integracao antes da tarefa existir. O registro veio depois, a pedido do operador, e o diff foi para o worktree `task/TASK-BG-105`. A `main` local voltou a ficar limpa, fora o rascunho que ja estava solto.

No desenvolvimento o React StrictMode cria o mapa, enquadra e descarta essa instancia. Um flag booleano que sobrevivia ao descarte deixava a instancia da tela sem `setView` e sem `fitBounds`: o painel aparecia e o mapa ficava cinza. O centro no construtor e o enquadramento preso a instancia que fica resolvem isso. O operador viu a tela cinza e, depois da correcao, aprovou.

Um ponto de partida definido depois da abertura nao puxa a camera. O marcador entra; a vista fica.

## Roteiro Sugerido de Validacao Manual (Usuario)

```
npm --prefix /run/media/thiagorod/HD-Ubuntu/repo-meus-ubuntu/eu-roteirizo-wt/task-TASK-BG-105 run dev
```

1. Abra Meu roteiro no metodo por gestos.
2. Confira se as ruas aparecem na abertura.
3. Crie uma parada e apague outra. O zoom e o centro tem que permanecer.
4. Confira o pinch e os botoes + e −.

## Desfecho e Validacao Real

Na pasta de integracao, antes do worktree, o operador viu o mapa cinza e depois aprovou a volta da vista com o auto zoom desligado. Os testes do `RouteMap`, do overlay de gestos e da integracao da `MapPage` passaram: criar, editar e clicar nao chamam `fitBounds` de novo, e abrir o traçado afastado nao chama `setZoom`.

Nada de seguranca, dado pessoal, performance ou requisito contradito apareceu nesta mudanca. O `npm ci` do worktree repetiu o aviso antigo de vulnerabilidades nas dependencias; nao veio de arquivo desta tarefa e nao foi tratado aqui.

```json mentor:memoria
{
  "resultado": "O mapa abre com vista do Rio, enquadra o conjunto uma vez e nao move a camera ao criar, apagar, selecionar ou editar parada. O traçado tambem nao sobe o zoom.",
  "aprendizados": [
    "Um flag de enquadramento unico sobrevive ao StrictMode, que descarta o primeiro mapa e deixa a instancia da tela sem vista.",
    "A correcao foi escrita na pasta de integracao antes da tarefa. O diff teve de ir para o worktree task/TASK-BG-105."
  ],
  "limites_conhecidos": [
    "O laboratorio continua com fitBounds proprio.",
    "Um ponto de partida definido depois da abertura nao puxa a camera."
  ]
}
```
