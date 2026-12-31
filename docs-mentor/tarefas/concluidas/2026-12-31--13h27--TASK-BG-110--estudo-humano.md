# TASK-BG-110 · No Meu roteiro, o grupo cujo icone esta no raio entra inteiro na parada, mesmo com endereco fora do circulo

<!-- mentor:plano:inicio -->

## Pedido

O operador agrupou endereços no laço e depois criou uma parada no carro. A edição desfez o hexágono, o raio passou a medir o pino original de cada endereço e, ao cancelar, o grupo não voltou. Ele quer o grupo como unidade: só o ícone entra na conta do raio; cancelar mantém o grupo; salvar é o momento em que o hexágono some e vira a parada.

## Causa

`OPEN_PARK_DRAFT` e `SET_DRAFT_RADIUS` ainda medem todos os pontos com `pointsWithinRadius`, inclusive membros de grupo. Em seguida `withoutNeutralPoints` desfaz o hexágono. `CANCEL_DRAFT` só fecha o rascunho.

## O que muda

- `src/utils/routing/builder.ts` — na parada do carro, o raio ignora o pino de endereço agrupado. O grupo entra e sai inteiro pelo ícone. Abrir a edição e mudar o raio não desfazem o hexágono. Cancelar não mexe nos grupos. Salvar tira do grupo quem entrou na parada. Endereço livre continua medido pelo próprio pino. Parada numerada fica de fora.
- `src/__tests__/utils/routing/builder.test.ts` — ícone no raio com pino fora; pino no raio com ícone fora; encolher o raio sem tirar o ícone; cancelar preserva o grupo; salvar remove o hexágono.
- `docs-mentor/arquitetura/ADR/ADR-014.md` — formaliza a restrição de isolamento do laboratório na terceira reconfirmação.
- `.agents/skills/consistencia-do-projeto/SKILL.md`, `.claude/skills/consistencia-do-projeto/SKILL.md`, `.agents/skills/.mentor-skills.json` e `.claude/skills/.mentor-skills.json` — cópias geradas da habilidade depois da ADR.

## Critérios de aceite

1. Grupo com ícone no raio entra inteiro, mesmo com endereço original fora. O hexágono permanece durante a edição.
2. Endereço agrupado cujo pino está no raio e cujo ícone está fora não entra sozinho; o hexágono permanece.
3. Encolher o raio sem tirar o ícone não parte o grupo.
4. Cancelar a criação devolve o mapa com o grupo intacto.
5. Salvar grava o grupo na parada e o hexágono some.
6. Endereço livre continua entrando pelo pino. Parada numerada continua de fora.

## Impacto

Meu roteiro, na parada criada no carro e no ajuste do raio da edição. O laço continua agrupando como hoje. O laboratório não muda.

## Riscos

A parada pode receber um endereço além do raio, porque o grupo entra como unidade. O aviso de endereço longe (RN-17) continua valendo.

## Proporcionalidade

Pediram o grupo como unidade no raio, no cancelar e no salvar. A proposta usa o grupo, o ícone e o rascunho que já existem. Dois arquivos de produto, do tamanho do pedido. A ADR-014 entra só porque a terceira reconfirmação da restrição de laboratório exige registro.

## Reuso

Existentes: `pointsWithinRadius`, `withoutNeutralPoints`, `haversine`, grupos neutros com `vehicleStop`.

Novos: nenhum módulo.

## Fora desta leva

O modo clássico, quando a parada nasce de um endereço.

## Revisão do plano em 30/12/26

A validação no mapa refutou a premissa de que o hexágono deveria sumir ao abrir a edição. O plano acima substitui o anterior nesse ponto, no pino agrupado e no cancelamento.

<!-- mentor:plano:fim -->

## Resumo da correcao

Na parada do carro, o raio só enxerga o ícone do grupo. Se o ícone está no círculo, o grupo inteiro entra na lista, mesmo com pino original fora. Se o ícone está fora, nenhum membro entra só porque o pino original caiu no raio. O hexágono permanece durante a edição. Cancelar mantém o grupo. Salvar tira o grupo e grava a parada. Endereço livre continua entrando pelo pino. Parada numerada fica de fora.

## Aprendizados ou armadilhas

A primeira correção dissolvia o hexágono ao abrir a edição. O raio voltava a medir o pino original e, ao diminuir o círculo, os endereços saíam um a um. Cancelar deixava esses endereços soltos.

O mapa reaplica o raio a cada mudança do rascunho. Recolocar o grupo inteiro nesse reaplicar desfaria o desmarque de um endereço. Na parada do carro, o mesmo raio não reabsorve o grupo.

Durante a edição o hexágono continua no mapa. Os pinos numerados dos membros agrupados só aparecem depois de salvar, quando o grupo vira a parada.

A suíte completa, o typecheck, o lint e o build falharam por causas que já estão na `main` e neste ambiente: formatação antiga, `osmium` e OR-Tools ausentes, e dois erros de tipo fora desta mudança. Os 75 testes do redutor passaram.

Segurança: `npm audit` neste worktree apontou 2 críticas (`vite` 7.3.7, servidor de desenvolvimento exposto; `cross-spawn` no Windows) e 19 altas, entre elas `axios`, `react-router` e `undici`. Nada disso foi corrigido nesta tarefa.

## Roteiro Sugerido de Validacao Manual (Usuario)

O servidor do worktree já está em `http://127.0.0.1:5173/`. Se precisar subir de novo, em `localhost` (o IP da rede em HTTP impede gravar o romaneio):

```
npm --prefix /run/media/thiagorod/HD-Ubuntu/repo-meus-ubuntu/eu-roteirizo-wt/task-TASK-BG-110 run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

1. Abra `http://localhost:5173/`, importe o romaneio e entre no Meu roteiro. Atualize a página para pegar esta correção.
2. Agrupe 3 endereços com o laço. O hexágono mostra 3.
3. Pare o carro com o ícone do grupo no raio. Use **Criar parada aqui**.
4. A lista deve trazer o grupo inteiro. O hexágono deve continuar no mapa.
5. Cancele. O grupo deve voltar como estava.
6. Crie a parada de novo e salve. O hexágono some e a parada fica com o grupo inteiro.
7. Com um grupo cujo ícone está fora do raio, o pino original de um membro dentro do círculo não deve entrar sozinho.

## Desfecho e Validacao Real

O teste vermelho da revisão foi visto antes do código novo: o hexágono sumia ao abrir a edição; o pino `b` (~17 m) entrava mesmo com o ícone do grupo em `c` (~56 m); cancelar não devolvia o grupo. Depois da correção, os 75 testes de `src/__tests__/utils/routing/builder.test.ts` passaram.

O operador conferiu no mapa em `http://localhost:5173/` e respondeu **ok validado**. A validação manual ficou registrada como aprovada.

O fechamento pediu a ADR-014: a restrição de não alterar agrupamento do produto chegou à terceira reconfirmação. A ADR mantém o isolamento do laboratório e deixa a correção de produto no Meu roteiro com plano aprovado.

Os gates declarados rodaram e falharam por pendências anteriores da `main` e do ambiente, não por este redutor. Tipos e build: os mesmos dois erros da `main`. Lint: 114 erros de formatação, nenhum em `builder.ts`. Testes: 12 falhas de OR-Tools/`osmium`; 2485 passaram.

```json mentor:memoria
{
  "resultado": "Na parada do carro o raio so enxerga o icone do grupo. O hexagono permanece na edicao, cancelar preserva o grupo e salvar o transforma na parada. Os 75 testes do redutor passaram. O operador validou no mapa e respondeu ok validado.",
  "aprendizados": [
    "Dissolver o hexagono ao abrir a edicao faz o raio voltar a medir o pino original e partir o grupo ao diminuir o circulo.",
    "O mapa reaplica o raio a cada mudanca do rascunho; o mesmo raio nao pode reabsorver o grupo.",
    "HTTP no IP da rede nao grava romaneio: crypto.subtle exige localhost ou HTTPS."
  ],
  "limites_conhecidos": [
    "O modo classico, quando a parada nasce de um endereco, ficou fora desta leva.",
    "Gates de tipo, lint, suite e build falharam por pendencias ja presentes na main e por osmium/OR-Tools ausentes neste ambiente.",
    "ADR-014: laboratorio nao altera agrupamento do produto; tarefa de produto no Meu roteiro pode, com plano aprovado."
  ]
}
```
