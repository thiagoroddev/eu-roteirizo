# TASK-BG-069 · Laboratorio: motor de roteamento do dossie e do card pela evidencia da rodada, nao pela selecao da tela

## Escopo anotado antes do plano

Fatia do epico TASK-BG-062, pedida pelo mantenedor em 08/10/26 depois da validacao da TASK-BG-067; vem antes da TASK-BG-068.

**Problema:** o campo "Motor de Roteamento" (metadados) e o `routingEngine` da secao da referencia no dossie completo mostram o motor **selecionado na tela agora**, nao o da rodada. Em `core/exportReport.ts` (~linha 590) a conta e `params.routingEngine ?? (inferencia pelo manifesto)`, e a pagina passa a selecao atual -- a selecao vence a evidencia gravada. Se o usuario troca o motor depois de rodar, o dossie mente.

**Evidencia ja gravada (sem mudar esquema):** o `roadGraphFingerprint` do manifesto codifica o motor no momento da rodada -- `valhalla:local`, sufixo `:time` (A* por tempo), `synthetic_geodesic_v1` (geodesico), hash do grafo (Local A*) -- produzido em `browser/LaboratoryPage.tsx` (~452, ~878) e `node/run.ts`, `node/benchmarkOrtools.ts`. Os trechos tambem carregam prova (`evidence.providerId === "valhalla"`, `timeBreakdown` no A* por tempo).

**Direcao:** um resolvedor unico em `core/` (evidencia da rodada primeiro; selecao da tela so sem evidencia), usado pelo dossie e pelo card de Resultados (que hoje tem a sua propria inferencia, so por trechos). Corrigir tambem o rotulo da secao da referencia, que nao cobre o geodesico. O plano tecnico vem quando a fatia for puxada.
