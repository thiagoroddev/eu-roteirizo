# TASK-BG-102 · Mostrar o tempo de calculo na secao Execucao dos resultados da rodada

<!-- mentor:plano:inicio -->

O tempo de calculo ja era gravado em `durationMs` e aparecia sem nome, no detalhe da linha Operacoes · CPU da tabela Resultados da Rodada. A linha Calculo fica no fim da secao Execucao. O texto e o milissegundo. A partir de 1 s, os minutos entram entre parenteses no mesmo texto (`70.799 ms (1min 11s)`). Abaixo de 1 s fica so o milissegundo, para nao mostrar `0 s` ao lado de `400 ms`. O menor tempo entre as receitas recebe o destaque; a referencia humana mostra o numero e nao concorre. Receita sem `durationMs` mostra `—`. Operacoes volta a mostrar so a contagem.

O numero nao e medido de novo. Em `runner.ts` ele comeca no inicio da receita e inclui a execucao e a avaliacao da rota. A preparacao da malha, comum a rodada, fica de fora.

Arquivos: `__utilidades-back-office__/routing-lab/core/comparisonColumns.ts` e `__utilidades-back-office__/routing-lab/core/comparisonColumns.test.ts`. O card e o Copiar Log leem a mesma matriz.

<!-- mentor:plano:fim -->

## Resumo da correcao

A linha Calculo foi acrescentada no fim da secao Execucao, depois de Motor e Receita. O milissegundo saiu do detalhe de Operacoes. Motor e Receita continuam o relogio partido da receita; Calculo e o durationMs inteiro.

## Aprendizados ou armadilhas

`durationMs` e relogio de parede da receita, nao tempo de CPU. A espera da malha, antes das receitas, nao entra nessa linha.

## Roteiro Sugerido de Validacao Manual (Usuario)

Com o laboratorio desta tarefa no ar, abra `http://192.168.1.101:5181/laboratorio` no celular, na mesma rede. Rode de novo a rodada. No fim de Execucao, a linha Calculo deve mostrar o milissegundo e, se passar de 1 s, a forma legivel. Operacoes fica so com a contagem.

```
npm --prefix /run/media/thiagorod/HD-Ubuntu/repo-meus-ubuntu/eu-roteirizo run dev:lab -- --host 0.0.0.0 --port 5181 --strictPort
```

## Desfecho e Validacao Real

O teste da matriz passou. A conferencia no celular ainda depende do operador: a linha so e vista de verdade na tabela Resultados da Rodada.
