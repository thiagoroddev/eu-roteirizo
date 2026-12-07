# TASK-BG-107 · A ancora so aparece na edicao e o traco conserva os enderecos salvos

## Resumo da correcao

Dois comportamentos no Meu roteiro.

1. Clicar uma parada ja criada mostrava o carro. A causa era a clausula de `selectedStop` no overlay: no modo gestos, a parada selecionada (e nao so a parada em edicao) virava ancora. O carro agora sai do rascunho. Parada estacionada na rua continua sem a segunda ancora. No modo classico, desagrupar a parada continua mostrando o carro.

2. Endereco incluido pelo laco sumia da parada anterior quando o traco criava a parada seguinte. Endereco incluido pelo raio ficava. A causa: `captureGroupsAlongRail` guarda a foto do grupo no momento da captura e `APPLY_GESTURE_STOPS` reconstruia a parada so com essa foto. O raio ja estava na foto; o laco entrou depois, so na parada salva. Se a parada ja existe e ja tem ordem, a regravacao conserva `pointIds`, `vehicleStop`, raio, sentido e rotulo. Captura sem parada salva continua criando a parada pela foto.

O teste de acerto do laco (selecionar uns e outros nao) nao muda. Esse caso ja estava resolvido.

## Plano

`src/pages/MapPage.tsx` — no Meu roteiro o carro da parada so aparece com a parada em edicao; no modo classico o carro do desagrupar continua.

`src/utils/routing/builder.ts` — ao regravar o traco, a parada que ja existe conserva os enderecos, a ancora e o raio salvos.

`src/__tests__/utils/routing/builder.test.ts` — a foto antiga do traco nao tira o endereco incluido depois.

`src/__tests__/pages/MapPage.test.tsx` — clicar a parada no Meu roteiro nao mostra o carro; editar mostra.

Criterios:

- No Meu roteiro, clicar uma parada ja criada nao mostra o carro. O carro aparece ao editar a parada.
- No modo classico, a parada agrupada segue sem carro e o desagrupar continua mostrando o carro.
- Quando o traco cria a parada seguinte, a parada anterior conserva o endereco incluido pelo laco depois da captura.

Proporcionalidade: dois consertos pontuais. O teste de acerto do laco fica de fora.

## Aprendizados ou armadilhas

A republicacao do traco so acontece quando um endereco novo e de fato capturado. Por isso a perda parecia aleatoria: sem captura nova, a parada salva nao era regravada.

## Roteiro Sugerido de Validacao Manual (Usuario)

No worktree desta tarefa:

`npm --prefix /run/media/thiagorod/HD-Ubuntu/repo-meus-ubuntu/eu-roteirizo-wt/task-TASK-BG-107 run dev:lab`

Meu roteiro, gestos:

1. Criar uma parada, salvar, clicar nela. O carro nao aparece.
2. Editar a mesma parada. O carro aparece.
3. Incluir um endereco pelo laco, salvar, seguir o traco ate nascer outra parada. O endereco do laco continua na parada anterior, junto com os do raio.

## Desfecho e Validacao Real

Testes do builder e da MapPage: 2 arquivos, 159 testes, todos verdes, inclusive os dois casos novos e o desagrupar do modo classico.

O operador testou no Meu roteiro com `dev:lab` e confirmou o resultado: clicar a parada salva nao mostra o carro, editar mostra, e o endereco incluido pelo laco permanece na parada anterior quando o traco cria a seguinte.

Nada encontrado na lista de reporte: seguranca, dado pessoal, performance, requisito ausente, gate vazio.

```json mentor:memoria
{
  "resultado": "No Meu roteiro o carro so aparece na edicao, e a parada regravada pelo traco conserva os enderecos salvos.",
  "aprendizados": [
    "A foto do traco nao recebe o que o laco incluiu depois. Regravar pela foto apaga so esses enderecos.",
    "O carro ao clicar vinha da parada selecionada, nao do rascunho."
  ],
  "limites_conhecidos": [
    "Endereco capturado depois nao entra sozinho numa parada ja salva. Ele vira parada nova.",
    "O acerto do laco que pegava uns enderecos e ignorava outros nao foi alterado."
  ]
}
```
