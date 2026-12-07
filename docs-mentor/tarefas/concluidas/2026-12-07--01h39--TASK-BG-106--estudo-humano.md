# TASK-BG-106 · Na edicao da parada o botao de laco vira selecionador em massa de enderecos

## Plano

Fora da edicao, o botao segue com o icone de laço e o texto "1. Laço (Agrupar)". Fechar o risco cria um grupo, como hoje.

Com a parada em edicao, esse botao deixa de ficar desativado. O icone passa a ser o ponteiro tracejado (`SquareDashedMousePointer`). O rotulo passa a dizer que o risco inclui enderecos na parada. Soltar um laço fechado manda os enderecos livres de dentro para o rascunho. Nao cria grupo.

Endereco que ja esta nesta parada nao e tocado, porque o toggle tiraria ele. Endereco de outra parada tambem fica de fora. Ao sair da edicao, o modo volta para navegar, para o proximo risco nao virar grupo sem querer.

O agrupamento automatico por distancia fica para depois. O laço normal permanece.

## Resumo da correcao

Ainda nao executada. O plano espera o Portao 1.

## Aprendizados ou armadilhas

O canvas hoje ignora o dedo enquanto a parada esta em edicao. O selecionador precisa do canvas so nesse modo.

## Roteiro Sugerido de Validacao Manual (Usuario)

```
npm --prefix /run/media/thiagorod/HD-Ubuntu/repo-meus-ubuntu/eu-roteirizo-wt/task-TASK-BG-106 run dev
```

1. No Meu roteiro, fora da edicao, circule enderecos. O laço continua criando grupo, com o icone de laço.
2. Abra a edicao de uma parada. O botao muda de icone e fica clicavel.
3. Circule enderecos livres. Eles entram na parada. Quem ja estava nao sai. Endereco de outra parada nao entra.
4. Saia da edicao. O botao volta a ser o laço de agrupar.

## Desfecho e Validacao Real

O plano foi aplicado no worktree. Fora da edição o laço continua criando grupo. Na edição da parada o mesmo botão fica habilitado, com outro ícone, e o laço fechado inclui só os endereços livres que ainda não estão nesta parada. O painel de salvar permanece visível.

O operador validou a primeira versão e, na tela, apontou dois furos. O laço durante a edição ainda criava grupo e caía em "Salve ou cancele a edição atual". Grupo neutro dentro do raio ficava de fora, embora ainda não fosse parada. A correção faz o laço incluir só o que o risco cerca, em qualquer edição aberta, e o raio puxa os endereços desses grupos. O operador validou essa correção na tela do Meu roteiro.

```json mentor:memoria
{
  "resultado": "Na edicao da parada o botao vira selecionador em massa e inclui so enderecos livres.",
  "aprendizados": [
    "Reusar o submodo laco esconderia o painel de salvar, entao a inclusao usa o submodo pick.",
    "TOGGLE_DRAFT_POINT remove o endereco se ele ja esta na parada, entao a inclusao filtra os membros atuais."
  ],
  "limites_conhecidos": [
    "Endereco que ja esta numa parada firmada da rota continua de fora do raio e do laco."
  ]
}
```
