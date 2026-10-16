# TASK-BG-089 · Laboratório: salvar e carregar a malha em arquivo (eu-roteirizo/routing-graph-snapshot/v1, botões Salvar malha em arquivo e Carregar malha de arquivo; 'Baixar Malha OSM' continua sendo o botão que tenta a Overpass) e semáforos do A* por tempo guardados no IndexedDB do laboratório pela impressão digital da malha e entregues prontos ao worker, sem a Overpass

## Plano (Portão 1)

**Origem.** Fatia 1 da TASK-BG-084. O operador aprovou a divisão e a ordem em 16/10/26 ("1-sim 2-na mesma"). A BG-090, cache por contenção, vem em seguida na mesma leva.

**Estado atual.**
- Nenhum código lê ou grava o formato `eu-roteirizo/routing-graph-snapshot/v1`. O arquivo do operador (`malha-run_2026-10-15T06-57-29-515Z.json`) veio de trabalho descartado. Na TASK-CHORE-065, um leitor provisório no scratchpad mostrou que a conversão é direta: `coords`, `adj` e `turnRestrictions.byNode/byViaWay` são listas de pares que viram `Map`.
- O `profile` traz o motor, as premissas, `timeCosts` e `trafficSignals.ids`.
- Os semáforos do A* por tempo são buscados no Overpass a cada rodada (`providers/trafficSignals.ts`, cache só em memória), dentro do `prepareLabRun`, chamado pelo worker na rodada e na avaliação da referência. O `prepareLabRun` já aceita `trafficSignals` injetados, e o CLI usa isso.

**O que muda, arquivo por arquivo.**
- `browser/graphSnapshot.ts` (novo): `toGraphSnapshot` e `parseGraphSnapshot`. Valida `format`, refaz os `Map` e recalcula `computeRoadGraphFingerprint` para comparar com o valor gravado.
- `browser/graphSnapshot.test.ts`: ida e volta (impressão digital, nós, arestas, restrições de conversão), recusa de formato errado ou incompleto, aviso de impressão digital divergente.
- `browser/trafficSignalsStore.ts` (novo): banco IndexedDB próprio do laboratório, com a impressão digital da malha como chave. Nunca lança erro.
- `browser/trafficSignalsStore.test.ts`: grava, lê, chave ausente e falha do IndexedDB.
- `browser/lab.worker.ts`: no motor `local-time`, lê os semáforos guardados para a impressão digital da malha e os injeta no `prepareLabRun`. Se vierem do Overpass, guarda. Vale para a rodada e para a avaliação da referência. O protocolo do worker não muda.
- `browser/lab.worker.test.ts`: com semáforos guardados, nenhuma chamada de `fetch`; sem eles, busca e guarda.
- `browser/components/RunControls.tsx`: botões "Salvar malha em arquivo" (com malha pronta) e "Carregar malha de arquivo" (seletor `.json`). "Baixar Malha OSM" continua sendo a nova tentativa no Overpass.
- `browser/components/RunControls.test.tsx`: estados e ações dos botões.
- `browser/LaboratoryPage.tsx`:
  - Salvar: grava a malha atual, os semáforos guardados e as premissas.
  - Carregar: valida o arquivo; avisa se há entregas fora da área da malha; grava os semáforos; usa a malha na rodada; guarda a malha no cache do app pelo retângulo da própria malha (`putCachedGraph`).

**Decisões.**
- Os semáforos ficam num banco do laboratório, e não no do app, porque mudar a versão do banco do app apagaria as malhas em cache, pelo código atual de upgrade.
- O protocolo do worker fica igual, porque o worker resolve os semáforos sozinho pela impressão digital.

**Alternativas.**
1. **JSON v1 (adotada):** o operador já tem um arquivo nesse formato.
2. **Extrato `.osm.pbf`:** fica para a TASK-BG-088.
3. **PMTiles (ADR-010):** é a substituição do Overpass no app, trabalho de outra ordem.

**Critérios de aceite.**
1. Ida e volta idêntica.
2. Recusa de arquivo inválido e aviso de impressão digital divergente.
3. O arquivo do operador é lido e a impressão digital confere.
4. Uma rodada `local-time` com semáforos guardados não faz chamada de rede.
5. Os botões aparecem nos estados certos.
6. Validação manual: carregar o arquivo e rodar A e E sem Overpass dá 937 m.

**Proporcionalidade.** Dois módulos pequenos, os botões e a ligação na página e no worker, sem mudar o protocolo do worker nem o banco do app.

**Aprovação.** O desenho foi aprovado pelo operador em 16/10/26 ("1-sim 2-na mesma"); este é o detalhamento arquivo por arquivo.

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
