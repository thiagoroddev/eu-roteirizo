# TASK-BG-090 · Cache da malha por contenção (src/services/graphCache.ts): sem a área exata, usar a menor malha guardada e válida cuja área contenha a pedida, lendo só as chaves; vale para o app e o laboratório; sem mudar a versão do banco do app, que apagaria as malhas em cache

## Plano (Portão 1)

**Origem.** Fatia 2 da TASK-BG-084. Divisão e ordem aprovadas pelo operador em 16/10/26 ("1-sim 2-na mesma"); esta é a sequência da TASK-BG-089, na mesma leva.

**Estado atual.** `src/services/graphCache.ts` guarda cada malha pela chave `bboxKey` (retângulo arredondado a cerca de 11 m). A leitura só acerta a chave idêntica, então um romaneio com área um pouco diferente baixa de novo da Overpass, mesmo havendo em cache uma malha que cobre toda a área. O app (`useRoadGraph`) e o laboratório usam o mesmo cache.

**O que muda, arquivo por arquivo.**
- `src/services/graphCache.ts`: `readCachedGraph` tenta a chave exata, como hoje. Se ela estiver ausente ou vencida, lista só as chaves (`getAllKeys`), converte de volta em retângulos, fica com os que contêm o pedido, ordena por área e usa a primeira malha válida (versão do esquema e validade). Nesse caso o estado é `contained`. A versão do banco e a do esquema não mudam.
- `src/__tests__/services/graphCache.test.ts`: os casos dos critérios.
- `src/services/graphDiagnostics.ts`: `cacheState` passa a aceitar `contained`.
- `src/constants/uiLabels.ts`: rótulo "área maior em cache".

**Critérios de aceite.**
1. A área contida é servida sem Overpass.
2. Entre várias malhas que contêm a área, vale a de menor área.
3. Malha vencida, de versão antiga ou só parcialmente sobreposta não serve.
4. A área exata continua com prioridade, e o diagnóstico registra `contained`.
5. A versão do banco não muda.

**Riscos.** Uma malha maior deixa o A* um pouco mais lento e muda a impressão digital da rodada. O estado `contained` deixa isso visível.

**Alternativas.**
1. Contenção pelas chaves (adotada).
2. Índice espacial (R-tree): desnecessário para poucas dezenas de chaves.
3. Ladrilhos ou PMTiles (ADR-010): trabalho de outra ordem.

**Proporcionalidade.** Uma busca dentro da leitura do cache e um estado novo no diagnóstico.

## Decisoes tomadas
PREENCHER: o que foi decidido durante a execucao, e por que

## O que nao foi feito, e por que
PREENCHER: escopo recusado, adiado, ou impossivel agora

## Testes de descoberta
PREENCHER: bordas que so apareceram ao implementar e viraram teste. "Nenhuma" e' resposta

## Aprendizados
PREENCHER: o que a proxima tarefa deveria saber. "Nada" e resposta legitima

## Roteiro Sugerido de Validacao Manual (Usuario)
PREENCHER: o que ja esta pronto para testar e sugestoes de passos praticos para o operador verificar no app (orientativo/sem bloqueio em prototipo)

## Desfecho e Validacao Real
PREENCHER: resultado da validacao manual e comportamento real observado no app, armadilhas de ambiente/concorrencia/UX e conclusao dos gates
