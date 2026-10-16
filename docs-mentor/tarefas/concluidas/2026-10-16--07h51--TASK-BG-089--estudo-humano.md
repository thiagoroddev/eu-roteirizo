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
- O protocolo do worker não mudou. O worker calcula a impressão digital da malha, lê os semáforos guardados para ela e os injeta no `prepareLabRun`, que já aceitava semáforos injetados. Quando os semáforos vêm do Overpass, ele os guarda. Isso vale para a rodada e para a avaliação da referência.
- Banco IndexedDB próprio do laboratório (`eu-roteirizo-laboratorio`, loja `trafficSignals`). Mudar a versão do banco do app apagaria as malhas em cache, pelo `upgrade` atual de `graphCache.ts`.
- `countPointsOutsideGraph` usa o retângulo dos nós com margem de 100 m. A malha não é recusada quando há entregas fora: a mensagem do estado avisa quantas.
- Ao carregar, o pedido de malha em andamento é descartado (`graphRequestRef`), e o `graphLoadRef` passa a apontar para a malha do arquivo, para a rodada usar essa malha em vez de baixar outra.
- A malha carregada também vai para o cache do app (`putCachedGraph`), com o retângulo dos próprios nós como chave. Hoje só uma área idêntica acerta essa chave; com a BG-090 (contenção), qualquer área contida nela passa a aproveitá-la.
- O perfil salvo leva `timeCosts = DEFAULT_TIME_COSTS`, que é o que o A* por tempo usa. Os semáforos saem com `source: "stored"`.

## O que nao foi feito, e por que
- Cache por contenção: é a TASK-BG-090, próxima fatia.
- Ler extrato `.osm.pbf`: é a TASK-BG-088.
- A malha carregada vale enquanto o romaneio não muda. Ao trocar de romaneio, a página volta a pedir a malha da nova área (ao cache e, se faltar, ao Overpass).

## Testes de descoberta
- O busca-semáforos tem cache em memória por área. Com a mesma malha nos dois testes do worker, o segundo passaria mesmo sem o banco novo. Cada teste usa uma malha com um nó extra em posição diferente: muda a área e a impressão digital.
- O arquivo real do operador (`malha-run_2026-10-15T06-57-29-515Z.json`) foi conferido fora do repositório: 855 nós, restrições 7 por nó e 4 por via, 205 semáforos, impressão digital confere, nenhuma entrega de A e E fora da malha, e salvar e reler mantém a impressão digital.

## Aprendizados
- A impressão digital da malha (`computeRoadGraphFingerprint`) inclui as restrições de conversão: sem elas, o arquivo do operador daria divergência. Serve de checagem de integridade do arquivo sem formato extra.
- O `upgrade` do banco do app limpa as malhas a cada versão nova. Qualquer loja nova ali apagaria o cache dos usuários; banco separado evita isso.

## Roteiro Sugerido de Validacao Manual (Usuario)
Pronto para testar no laboratório (`npm run lab`), mesmo com a Overpass fora do ar:
1. Abra o romaneio de teste A (ou E). Com a Overpass fora, o estado mostra "Sem malha OSM... Modo sintético ativo".
2. Clique em "Carregar malha de arquivo" e escolha `malha-run_2026-10-15T06-57-29-515Z.json`. O estado deve mostrar "Malha carregada de arquivo (855 nós viários; 205 semáforos)", sem aviso de entregas fora.
3. Escolha o motor "A* por tempo" e rode "Âncoras na Rota do Operador": deve dar 937 m, como a referência.
4. Clique em "Salvar malha em arquivo": o download traz o mesmo conteúdo (o arquivo novo, carregado de novo, mostra a mesma contagem).
5. Pontos de atenção: carregar um arquivo de outra área deve avisar "N entrega(s) fora da área da malha"; um arquivo qualquer (não malha) deve aparecer como "Arquivo de malha recusado".

## Desfecho e Validacao Real
Malha em arquivo, botões e semáforos guardados implementados. O gate de testes foi registrado vermelho antes da implementação, e os resultados finais dos gates ficam em `gates` no JSON. O arquivo real do operador é lido e volta idêntico. Validação manual: o operador carregou a malha de arquivo no laboratório e rodou sem a Overpass, e aprovou em 16/10/26 ("ok validado"). Portão 2 autorizado em 16/10/26 ("sim").
