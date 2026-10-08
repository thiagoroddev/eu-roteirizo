# TASK-BG-069 · Laboratorio: motor de roteamento do dossie e do card pela evidencia da rodada, nao pela selecao da tela

<!-- mentor:plano:inicio sha256="dc5f940ff93373467588f06fbf1aa423f2ff0f5cb6e23d25d0493a00205605dc" -->

## Plano (08/10/26)

Pedido do mantenedor: corrigir o "Motor de Roteamento" do dossie, que mostra a selecao atual da tela, numa fatia do epico BG-062 antes da BG-068.

**Causa:** `core/exportReport.ts` fazia `params.routingEngine ?? (inferencia pelo manifesto)`; a pagina passa a selecao atual, que vencia a evidencia gravada.

**Correcao:** `resolveRunRoutingEngine` em `core/manifest.ts` -- evidencia da rodada primeiro (`roadGraphFingerprint` `valhalla:local` / sufixo `:time` / `synthetic_geodesic_v1` / hash = Local; trechos com prova Valhalla ou `timeBreakdown`), selecao da tela so sem evidencia. Usado pelo dossie (metadados e secao da referencia, cujo rotulo passa a cobrir o geodesico) e pelo card de Resultados (que recebe o fingerprint da rodada pela pagina). Sem mudar esquema.

- `__utilidades-back-office__/routing-lab/core/manifest.ts` - resolveRunRoutingEngine: motor da rodada pela evidencia (roadGraphFingerprint gravado; trechos Valhalla; trechos com timeBreakdown), selecao da tela so como fallback
- `__utilidades-back-office__/routing-lab/core/exportReport.ts` - dossie usa o resolvedor (evidencia antes da selecao) nos metadados e na secao da referencia; rotulo da referencia cobre o geodesico
- `__utilidades-back-office__/routing-lab/browser/components/ComparisonTable.tsx` - card usa o mesmo resolvedor, com o fingerprint da rodada
- `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.tsx` - passa o roadGraphFingerprint do manifesto ao card
- `__utilidades-back-office__/routing-lab/core/manifest.test.ts` - casos do resolvedor
- `__utilidades-back-office__/routing-lab/core/exportReport.test.ts` - dossie com manifesto A* por tempo e selecao 'local' mostra A* por tempo

Avaliacao: P, baixa complexidade. Gates via `node mentor.mjs task gates TASK-BG-069`.

<!-- mentor:plano:fim -->

## Escopo anotado antes do plano

Fatia do epico TASK-BG-062, pedida pelo mantenedor em 08/10/26 depois da validacao da TASK-BG-067; vem antes da TASK-BG-068.

**Problema:** o campo "Motor de Roteamento" (metadados) e o `routingEngine` da secao da referencia no dossie completo mostram o motor **selecionado na tela agora**, nao o da rodada. Em `core/exportReport.ts` (~linha 590) a conta e `params.routingEngine ?? (inferencia pelo manifesto)`, e a pagina passa a selecao atual -- a selecao vence a evidencia gravada. Se o usuario troca o motor depois de rodar, o dossie mente.

**Evidencia ja gravada (sem mudar esquema):** o `roadGraphFingerprint` do manifesto codifica o motor no momento da rodada -- `valhalla:local`, sufixo `:time` (A* por tempo), `synthetic_geodesic_v1` (geodesico), hash do grafo (Local A*) -- produzido em `browser/LaboratoryPage.tsx` (~452, ~878) e `node/run.ts`, `node/benchmarkOrtools.ts`. Os trechos tambem carregam prova (`evidence.providerId === "valhalla"`, `timeBreakdown` no A* por tempo).

**Direcao:** um resolvedor unico em `core/` (evidencia da rodada primeiro; selecao da tela so sem evidencia), usado pelo dossie e pelo card de Resultados (que hoje tem a sua propria inferencia, so por trechos). Corrigir tambem o rotulo da secao da referencia, que nao cobre o geodesico. O plano tecnico vem quando a fatia for puxada.

## Decisoes tomadas
- **Sem mudar o esquema do manifesto:** o `roadGraphFingerprint` ja grava o motor no momento da rodada; o defeito era so a ordem (selecao da tela antes da evidencia).
- **Resolvedor unico** `resolveRunRoutingEngine` em `core/manifest.ts`: fingerprint -> trechos (prova Valhalla, `timeBreakdown`) -> selecao da tela -> fallback. Dossie e card usam o mesmo; o card perdeu a inferencia propria da BG-067.
- **Rotulo da secao da referencia** (`routingEngine: ...`) passou a cobrir o geodesico, que antes saia como "Local (A*)".

## O que nao foi feito, e por que
- Campo de motor explicito no manifesto: desnecessario enquanto o fingerprint carregar o motor; rodadas antigas sem fingerprint continuam caindo na selecao da tela (sem evidencia, nao ha como reconstruir).

## Desfecho e Validacao Real
Comportamento nos testes automatizados (suite inteira verde): dossie com manifesto A* por tempo (`abc:time`) e tela em "Local" mostra "A* por tempo (protótipo)" e nao "Local (A*)"; resolvedor coberto em `core/manifest.test.ts` (fingerprint vence a selecao; sem fingerprint vale a prova dos trechos; sem prova, a selecao ou o fallback). Testes anteriores do dossie e do card (que passam o motor sem manifesto) seguem verdes: sem evidencia, a selecao continua valendo.

Validacao manual real: sugerida e nao bloqueante (prototipo) -- rodar com A* por tempo, trocar o motor da tela para Local e copiar o dossie e olhar o cabecalho do card: os dois devem dizer A* por tempo.

Gates (worktree, evidencia em `docs-mentor/.evidencias/logs/`): tipos ✓, lint ✓, testes ✓, build ✓.

```json mentor:memoria
{
  "resultado": "Motor de roteamento do dossie completo e do card passa a vir da rodada (roadGraphFingerprint gravado e prova dos trechos) por um resolvedor unico em core/manifest.ts; a selecao atual da tela so vale sem evidencia.",
  "aprendizados": [
    "O manifesto ja codifica o motor no roadGraphFingerprint (valhalla:local, sufixo :time, synthetic_geodesic_v1, hash = Local A*); metadado de execucao deve vir do que a rodada gravou, nao do estado atual da UI."
  ],
  "limites_conhecidos": [
    "Rodada antiga sem fingerprint e sem trechos cai na selecao da tela."
  ]
}
```
