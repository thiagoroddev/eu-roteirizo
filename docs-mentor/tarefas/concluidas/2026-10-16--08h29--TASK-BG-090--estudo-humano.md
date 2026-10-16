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
- A contenção compara a área pedida já arredondada pelo `bboxKey` com as chaves guardadas. Os dois lados ficam com a mesma precisão (cerca de 11 m).
- Entre as candidatas, a ordem é a área do retângulo, da menor para a maior. Uma candidata vencida ou de versão antiga é pulada e a seguinte é usada.
- A área exata continua com prioridade. Se ela estiver vencida, uma malha maior e válida serve: antes isso virava download da Overpass.
- O estado `contained` aparece no diagnóstico da tela de configurações como "área maior em cache".
- **Cobertura mínima (replanejamento aprovado pelo operador em 16/10/26, "opção 1").** Na validação manual, nenhum dos testes A, B e C abriu com a malha do arquivo vinda do cache. O motivo: o app e o laboratório pedem a área das entregas com 600 m de folga, e a malha do arquivo cobre só cerca de 1 km; a área pedida passava de 120 a 160 m para fora. Agora o `GraphCacheOptions.coverage` diz a menor área que uma malha guardada precisa conter: os pontos com `CACHE_COVERAGE_MARGIN_METERS` = 150 m. O download continua com 600 m. Conferido com os números reais: com 600 m nenhum dos testes A, B, C e E cabia na malha do arquivo; com 150 m, todos cabem.
- A versão do banco (`DB_VERSION`) e a do esquema (`CURRENT_SCHEMA_VERSION`) não mudaram, então as malhas em cache dos usuários continuam lá.

## O que nao foi feito, e por que
Malhas duplicadas ou sobrepostas no cache não são unificadas nem limpas: cada área baixada continua sendo uma entrada. Unificar é o caminho dos ladrilhos/PMTiles (ADR-010).

## Testes de descoberta
A validação manual mostrou o que os testes automáticos não pegaram: eles usavam retângulos inventados, e não a folga real de 600 m dos chamadores. Os dois testes de cobertura mínima reproduzem o caso: a malha guardada cobre as entregas, mas não toda a folga do download.
Os três controles negativos (sobreposição parcial, versão antiga e prioridade da área exata) já passavam antes da implementação e continuam passando, o que prova que a contenção não aceita o que não deve.

## Aprendizados
A chave do cache já é o retângulo: decidir a contenção só pelas chaves evita carregar malhas inteiras na memória para descartar.

## Roteiro Sugerido de Validacao Manual (Usuario)
Pronto para testar no app ou no laboratório:
1. Com a malha do teste A carregada de arquivo no laboratório (TASK-BG-089), ou com qualquer área já aberta no app antes, abra um romaneio menor dentro da mesma região.
2. A malha deve vir sem a Overpass. Em Configurações → diagnóstico da malha, a última amostra deve dizer "área maior em cache".
3. Atenção: um romaneio que sai da área guardada continua precisando da Overpass, e isso é o esperado.

## Desfecho e Validacao Real
O cache por contenção foi implementado em `graphCache.ts` e serve ao app e ao laboratório. O gate de testes foi registrado vermelho antes (três casos de contenção falhando) e passou depois. Os resultados finais dos gates estão em `gates` no JSON (2.157 de 2.157 testes). Validação manual: na primeira tentativa, os testes A, B e C não abriram com a malha do cache por causa da folga de 600 m (ver Decisões). Com a cobertura mínima de 150 m, o operador validou em 16/10/26 ("validado"). Portão 2 autorizado em 16/10/26 ("pode fechar").
