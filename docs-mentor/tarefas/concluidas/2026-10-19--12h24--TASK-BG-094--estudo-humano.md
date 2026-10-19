# TASK-BG-094 · Laboratório: a seção 2.2 do dossiê (core/exportReport.ts) diz sempre 'Tolerância a descontinuidades urbanas com fallback haversine calibrado (1.35x)', mas desde a TASK-BG-093, com malha OSM, par sem caminho não é estimado e a tentativa falha com o motivo; a estimativa (linha reta x 1,35) só vale sem malha (provedor sintético). A linha passa a dizer o que a rodada usou: com malha, sem estimativa; sem malha, estimativa geodésica x 1,35


<!-- mentor:plano:inicio -->
## Plano técnico (Portão 1)

### Problema

A seção 2.2 do dossiê (`__utilidades-back-office__/routing-lab/core/exportReport.ts`, generateFullLabReport) escreve
sempre "Tolerância a descontinuidades urbanas com fallback haversine calibrado (1.35x)". Visto na rodada
run_2026-10-18T04-15-28-165Z (A* por tempo, malha OSM de 1465 nós). O texto contradiz o código em todos os motores:

| Rodada | O que o código faz (`providers/prepareLabRun.ts`) |
|---|---|
| Local A* e A* por tempo com malha | sem estimativa: par sem caminho volta sem caminho e a tentativa falha com o motivo (TASK-BG-093) |
| Valhalla | sem `fallbackProvider`: par sem caminho volta sem caminho |
| Sem malha (sintético) | todo trecho estimado: veículo pela linha reta × 1.25 (`SyntheticRoadProvider`), caminhada pela linha reta (`LocalWalkingProvider` sem malha) |

O fator 1.35 só existe na estimativa dos provedores Local A* e A* por tempo quando ligada, o que hoje só acontece
nas ferramentas de bancada (`node/benchmarkOrtools.ts`, `node/compararTempo.ts`), nunca numa rodada do laboratório.

### O que muda

- **[MODIFY]** `__utilidades-back-office__/routing-lab/providers/syntheticRoadProvider.ts`: exporta
  `DEFAULT_SYNTHETIC_DETOUR_FACTOR = 1.25` e o usa como padrão.
- **[MODIFY]** `__utilidades-back-office__/routing-lab/core/exportReport.ts`: a linha "Política de Roteamento" sai do
  motor da rodada (`effectiveEngine`, já lido da evidência): `synthetic` → estimativa (veículo linha reta × fator da
  constante, caminhada linha reta); demais → sem estimativa, a tentativa falha com o motivo. No mesmo arquivo:
  o rótulo do motor sintético na seção 1 ("fator urbano 1.35x", linha 808) e o provedor sintético da seção 2.2
  passam a mostrar o fator da constante; a coluna "Status Viário" da seção 6 (linha 1126), que hoje chama de
  "Estimado" tudo que não é `connected`, passa a ler a evidência do trecho: `unavailable` (ou distância infinita)
  → "Sem caminho"; `fallback`, `synthetic` ou `estimatedAccess` → "Estimado"; o resto → "Conectado".
- **[MODIFY]** `__utilidades-back-office__/routing-lab/core/exportReport.test.ts`: os três critérios abaixo.

### Critérios de aceite

1. Com malha (Local A*, A* por tempo) e no Valhalla, o dossiê não fala em fallback nem em 1.35x e diz que par sem
   caminho não é estimado e a tentativa falha com o motivo.
2. Sem malha, o dossiê diz que todo trecho é estimado: veículo pela linha reta × 1.25 (da constante) e caminhada
   pela linha reta; o rótulo do motor sintético mostra o mesmo fator.
3. Na seção 6, trecho sem caminho (evidência `unavailable`) aparece como "Sem caminho", não "Estimado"; trecho
   estimado continua "Estimado". Caso real: dossiê de 19/10/26 08:10 (run_2026-10-19T10-54-39-278Z), trechos 1 e 33
   da referência, com distância "Infinito", marcados "Estimado".

### Acréscimo (19/10/26, depois da validação do dossiê)

O balão do trecho no mapa (`__utilidades-back-office__/routing-lab/browser/components/LaboratoryMap.tsx`, linha 1751) diz "Estimativa geodésica" para todo trecho não comprovado pela malha, inclusive o sem caminho, e a distância sai "Infinity km" (`labMapPopups.ts`, `formatDist`), também na barra do trecho (`LegInspector.tsx`). Visto no Lab em 19/10/26 10:41, trecho 33/33 do romaneio de 15-12-2025.

- **[NEW]** `__utilidades-back-office__/routing-lab/core/legSituation.ts`: `situacaoDoTrecho(leg)` → `sem-caminho` (evidência `unavailable`, `missing` ou distância infinita), `estimado` (`estimatedAccess`, `fallback`, `synthetic`) ou `conectado`. O dossiê (`statusViarioDoTrecho`) e o mapa passam a usar a mesma regra.
- **[MODIFY]** `LaboratoryMap.tsx`: o balão diz "Sem caminho na malha" quando não há caminho; a linha tracejada continua, para mostrar a ligação.
- **[MODIFY]** `labMapPopups.ts`: `formatDist` devolve "sem caminho" para distância infinita.
- **[MODIFY]** `LegInspector.tsx` (visto na validação do mapa, 19/10/26): a barra e os detalhes do trecho tinham formatador próprio e montavam o km direto do número, por isso a barra #1/33 ainda dizia "Infinity km". Passam a usar o `formatDist` de `labMapPopups.ts`. No trecho sem caminho, os detalhes não dizem "linha reta/aérea" e o Status diz "Sem caminho na malha". O aviso amarelo, que dizia "conexão direta entre os pontos de entrega", passa a dizer "A malha carregada não liga estes dois pontos. Carregue uma malha que cubra os dois." (visto no segundo print da validação, 19/10/26).
- **Critérios:** (4) o balão do trecho sem caminho diz "Sem caminho na malha", e o estimado continua "Estimativa geodésica"; (5) a distância infinita aparece como "sem caminho"; (6) na barra e nos detalhes do trecho, o sem caminho diz "sem caminho" e "Sem caminho na malha", nunca "Infinity km" nem "linha reta", e o aviso manda carregar malha que cubra os dois pontos, sem falar em conexão direta.
- **Validação:** testes com vermelho antes do verde e, na tela, o mesmo Lab aberto: passar o mouse no trecho 33 e olhar a barra do trecho 1.

### Fora do escopo

O 1.35 das ferramentas de bancada (`benchmarkOrtools`, `compararTempo`), que ligam a estimativa de propósito.
A partida e a malha: "sem caminho da partida" vem de malha insuficiente no Lab, e a partida é a do JSON do app
(decisão do mantenedor, 19/10/26). A formatação "Infinito"/"Infinityx" e o horário em UTC do dossiê também ficam fora.

### Validação

Teste automatizado (vermelho antes do verde) e gates declarados. Na tela: exportar o dossiê de uma rodada e ler a
seção 2.2.
<!-- mentor:plano:fim -->

## Resumo da correcao
- **Causa:** o dossiê escrevia textos fixos que a TASK-BG-093 deixou falsos. A seção 2.2 dizia sempre "fallback haversine calibrado (1.35x)". A coluna "Status Viário" da seção 6 chamava de "Estimado" tudo que não era `connected`, inclusive o trecho que a malha não alcança. O rótulo e o provedor do motor sintético diziam 1.35, mas o provedor usa 1.25.
- **Correção:** `providers/syntheticRoadProvider.ts` exporta `DEFAULT_SYNTHETIC_DETOUR_FACTOR = 1.25` e o usa como padrão. Em `core/exportReport.ts`, a política de roteamento sai do motor da rodada (`effectiveEngine`). Com malha ou Valhalla, ela diz "par sem caminho na malha não é estimado; a tentativa falha e diz o motivo". Sem malha, diz "veículo pela linha reta × 1.25 e caminhada pela linha reta". O rótulo e o provedor sintéticos leem a constante. A coluna "Status Viário" usa `statusViarioDoTrecho`, que lê a evidência do trecho: `unavailable`, `missing` ou distância infinita viram "Sem caminho"; `estimatedAccess`, `fallback` ou `synthetic` viram "Estimado"; o resto é "Conectado".
- **Conferido no código antes de escrever:** o `× 1,35` dos provedores com malha só liga com `fallbackOnUnreachable`, que só as ferramentas de bancada (`node/compararTempo.ts`, `node/benchmarkOrtools.ts`) usam. Nenhuma rodada do Lab muda o fator sintético (`prepareLabRun.ts` usa o padrão). Sem malha, a caminhada é linha reta pura (`LocalWalkingProvider`, `fallbackOnUnreachable: !hasGraph`).

## Aprendizados ou armadilhas
- O plano supôs que a barra do trecho usava o `formatDist` de `labMapPopups.ts`. Não usava: o `LegInspector.tsx` tinha cópia própria e duas linhas montavam o "km" direto do número. A validação na tela pegou ("#1/33 … Infinity km"). Agora o inspetor importa o formatador do mapa, e a cópia saiu.
- Os testes novos foram parar primeiro no último `describe` do arquivo, onde `mockScenario` e `mockAttempts` não existem, e o vermelho saiu por `ReferenceError`. Foi preciso movê-los para o `describe` principal antes de registrar o vermelho do TDD.
- `${...}` dentro de aspas duplas não interpola: o rótulo sintético saiu literal até virar template string. O teste do rótulo pegou.
- Os dossiês antigos salvos em `__utilidades-back-office__/romaneios/` continuam com o texto antigo. São registros do que foi gerado na época e não foram tocados.
- Decisão do mantenedor (19/10/26): a partida do Lab é a do JSON do app; "sem caminho da partida" vem de malha insuficiente. Por isso a orientação "carregue uma malha maior" ficou como está.

## Roteiro Sugerido de Validacao Manual (Usuario)
1. No Lab, rode um romaneio com o A* por tempo e uma malha que cubra a rota. Exporte o dossiê.
2. Seção 2.2: a "Política de Roteamento" deve dizer "par sem caminho na malha não é estimado; a tentativa falha e diz o motivo". Não deve aparecer 1.35 nem "fallback".
3. Rode de novo com uma malha que não cubra algum trecho, como o romaneio de 15-12-2025 de hoje. Na seção 6, os trechos sem caminho devem aparecer como "Sem caminho", e não "Estimado".
4. Nessa mesma rodada, passe o mouse no trecho sem caminho do mapa: o balão diz "sem caminho" e "Sem caminho na malha". Selecione o trecho 1: a barra embaixo diz "sem caminho", e não "Infinity km". Abra "Detalhes": nada de "linha reta/aérea", o Status diz "Sem caminho na malha", e o aviso amarelo diz "A malha carregada não liga estes dois pontos. Carregue uma malha que cubra os dois."

## Desfecho e Validacao Real
- **Comportamento observado:** os testes conferem as três situações. A política aparece por motor, sem 1.35 em Local, A* por tempo e Valhalla. A rodada sintética mostra o fator 1.25 na política e no rótulo. Na seção 6, o trecho `unavailable` com distância infinita sai "Sem caminho", o trecho `fallback` sai "Estimado" e o conectado sai "Conectado".
- **TDD:** vermelho registrado antes da implementação (`task gate --esperando-vermelho`, com os 3 testes novos falhando pelos motivos certos).
- **Gates:** tipos e lint aprovados. O lint primeiro reprovou duas linhas em branco do teste movido, e o `prettier` corrigiu. Testes e build estão registrados abaixo.
- **Varredura do §6:** nada encontrado.
- **Resultado dos gates:** tipos, lint, testes e build aprovados pelo `task gate` depois do acréscimo (testes: 2234, saída 0). As duas falhas anteriores do gate de testes foram timeout de 5 s de um teste do `LaboratoryPage` que já era lento (cerca de 2 s sozinho), com o Lab e outras sessões disputando a máquina; nesta rodada ele passou sem mudança no teste.
- **Acréscimo do mapa (19/10/26):** validado na tela pelo mantenedor no trecho 33/33 do romaneio de 15-12-2025: o balão diz "Distância de veículo: sem caminho · Sem caminho na malha". A mesma validação mostrou a barra #1/33 ainda com "Infinity km". Corrigido no `LegInspector.tsx`, com o vermelho registrado antes (só o teste novo falhou). Na revisão, a barra com o `formatDist` inteiro mudaria trecho curto de "0.11 km" para "113 m", mudança não pedida: a barra continua em km e só o sem caminho passa pelo `formatDist`, com teste. Os 36 testes do inspetor passam. O segundo print mostrou barra, detalhes e Status certos, mas o aviso amarelo ainda dizia "conexão direta entre os pontos de entrega". Corrigido também, com vermelho registrado antes (só o teste novo falhou) e 37 testes do inspetor verdes. Validado na tela pelo mantenedor (terceiro print, 19/10/26): trecho 1/33 com "Distância de veículo: sem caminho", "Status: Sem caminho na malha" e o aviso "A malha carregada não liga estes dois pontos. Carregue uma malha que cubra os dois."; balão do trecho 33/33 com "sem caminho" e "Sem caminho na malha". Tipos e lint aprovados de novo.
- **Revisão de task:** registrada de novo depois do acréscimo (10 arquivos), com 1 observação, descartada com motivo (o ramo "Provedor: Sintético" sem informação da malha já existia antes e fica fora do escopo).
