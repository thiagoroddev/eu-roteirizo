# TASK-BG-065 · Laboratorio: numeracao unica de parada no dossie inteiro (explicabilidade e relacao de trechos viarios)

<!-- mentor:plano:inicio sha256="3207fdc2da53e60eed77004d0e263399086d87a47dc898f5ca79800479753433" -->

## Plano aprovado (Portao 1, 08/10/26)

### Contexto
O "item 2 completo" separado da TASK-BG-061 (ex-item 5 da TASK-BG-039, descartado la por se achar que
a explicabilidade e os trechos viarios estavam fora do dossie). Como as Secoes 5 e 6 do dossie sao
parte do dossie, a numeracao unica de parada volta a ser para fazer. So camada de relatorio
(`core/exportReport.ts`); zero mudanca no motor (`core/trace.ts`), elegibilidade ou score.

Objetivo: o dossie inteiro identifica paradas por `Parada #<posicao na rota>` -- a mesma numeracao da
Secao 4 (ja corrigida na TASK-BG-061) e do card `RouteDetailsList` (`idx + 1`) -- no lugar dos ids
internos (`stop_g9`, `stop_addr:...`, `del_addr:...`).

### O que muda, arquivo por arquivo
- `core/exportReport.ts`
  1. **Mapa `id -> "Parada #N"`** montado em `generateFullLabReport` (que tem `focusedAttempt.routeSequence` + `stops` + `scenario.deliveries`): para cada posicao N na rota, mapeia o id da parada (`stop_gX`/`stop_addr:...`) e cada entrega membro (`del_addr:...`) e seu `pointId` -> N. Passado aos dois consumidores.
  2. **Explicabilidade (Secao 5, `generateStepTraceReport`, ~`:421`):** cabecalho do passo `De: Parada #N ➔ Para: Parada #M` (origem nula = Partida); tabela de candidatos `Parada #N (<pointId/rotulo>)`; `rationale` em prosa -- que so cita origem e escolhido -- com substituicao **dirigida** desses 2 ids conhecidos por `Parada #N`, removendo o prefixo "Parada"/"Parada #" ja presente para nao gerar "Parada Parada #N".
  3. **Relacao de Trechos Viarios (Secao 6, inline em `generateFullLabReport`, ~`:819`):** De/Para passam a `Parada #N · <endereco>` -- **anota, nao substitui** (o leg e a nivel de entrega, mais fino que a parada; o endereco->endereco e o valor da tabela). Partida 🚗 / Retorno 🏁 intactos.
- `core/exportReport.test.ts` - caracterizacao previa + casos novos dos 3 criterios de aceite.

### Decisoes confirmadas (Portao 1)
- (a) **So camada de relatorio, sem tocar `core/trace.ts`.** O motor nao conhece a posicao final dos candidatos durante a busca; so o relatorio tem o `routeSequence` final. Aprovado.
- (b) **Secao 6: anotar `Parada #N · endereco`, nao substituir.** Preserva o detalhe de endereco. Aprovado.

### Achados da investigacao (TASK-BG-061/BG-065)
- A `rationale` em prosa e cozida no motor (`core/trace.ts:104-110, 252, 346, 405`), com os ids embutidos; o `CandidateEvaluation` (`core/trace.ts:16`) nao carrega posicao na rota.
- A prosa so referencia origem e escolhido (candidatos ficam na tabela), entao a troca na prosa e dirigida a 2 ids conhecidos por passo -- nao e varredura global de tokens.
- A Secao 6 e inline em `generateFullLabReport` (`:819-835`), usando `leg.fromDeliveryId`/`toDeliveryId`.

### Reuso · Impacto · Riscos · Proporcionalidade
- **Reuso:** `routeSequence`/`stops`/`scenario.deliveries` ja em maos; `fmtDist`/`fmtDur`; numeracao `idx+1` (Secao 4 e card). Nenhum artefato novo.
- **Impacto:** so o texto do dossie (Secoes 5 e 6). Sem dependencia nova, sem ADR, sem motor.
- **Riscos:** (a) "Parada Parada #N" na prosa -- mitigado por substituicao dirigida + teste; (b) id de leg fora do mapa -> fallback mantem o campo atual.
- **Proporcionalidade:** um mapa + ajustes em duas secoes do mesmo arquivo + testes. Y do tamanho de X.

### Avaliacao
Complexidade **Moderada**, dominante **profundidade de raciocinio** (mapa delivery->parada e prosa sem duplicar "Parada"); acoplamento baixo, validacao deterministica por teste. Perfil geral, effort medio. Habilidade: `test-design`.

### Gates
`npm run typecheck`, `npm run lint`, `npm run test`, `npm run build` (comandos do `contexto.json`), via `node mentor.mjs task gates TASK-BG-065`.

<!-- mentor:plano:fim -->

## Decisoes tomadas
- **Mapa compartilhado** `id -> "Parada #N"` em `generateFullLabReport` (helper `construirRotulosDeParada`), a partir de `routeSequence` + `stops` + `scenario.deliveries`, cobrindo o stopId, as entregas membro e os pointIds.
- **Seccao 5** (`generateStepTraceReport` ganhou o param `rotulos`): cabecalho `De: Parada #N ➔ Para: Parada #M` e candidatos `Parada #N (<pointId>)` via o mapa; a `rationale` via `aplicarRotulosEmTexto`.
- **Seccao 6** (inline): helper `rotularTrecho` anota `Parada #N · <endereco>` (notes || pointId), mantendo Partida 🚗 / Retorno 🏁.
- **Refinamento da tecnica aprovada:** a troca na `rationale` passou de "dirigida a 2 ids" para "varredura do mapa com guarda numerica". E a mesma abordagem e o mesmo efeito aprovados (camada de relatorio, sem tocar o motor), so mais segura: a prosa usa `pointId ?? id` (heterogeneo entre os builders de `core/trace.ts`) e pointIds curtos colidem com numeros ("90m"). A guarda so troca chaves puramente numericas quando precedidas de "Parada "/"Parada #"; ids distintos sao trocados livres; chaves processadas da mais longa para a mais curta (colisao `stop_g1`/`stop_g11`). Nao muda escopo, comportamento observavel nem dependencia.

## O que nao foi feito, e por que
- Nao toquei `core/trace.ts` (motor): a prosa e limpa na camada do relatorio (decisao (a) do Portao 1). O motor nao conhece a posicao final dos candidatos durante a busca.
- Seccao 6 anota, nao substitui (decisao (b)): preserva o detalhe endereco->endereco.

## Testes de descoberta
- A `rationale` usa `pointId ?? id` e os builders variam (`core/trace.ts:104,110,252,346,405`); pointIds curtos (ex.: "20", "85") colidem com distancias/tempos no texto. So apareceu ao mapear: resolvido com a guarda numerica e o processamento da chave mais longa para a mais curta. Virou teste ("rationale usa Parada #N sem duplicar prefixo", com assercao de que "90m" sobrevive).

## Aprendizados
- A numeracao unificada pertence a camada do relatorio: so ela tem o `routeSequence` final; o motor (`core/trace.ts`) nao sabe a posicao final dos candidatos no momento da busca.
- A prosa cozida com ids e fragil de reescrever; a guarda numerica + ordenacao por tamanho da chave e o que torna a substituicao segura.

## Roteiro Sugerido de Validacao Manual (Usuario)
Pronto para testar (orientativo, sem bloqueio; prototipo, `validacao: nao_requer`):
1. Gerar o dossie de um romaneio no A*/Valhalla.
2. Seccao 5 (Explicabilidade): cabecalho, candidatos e a frase da justificativa devem usar `Parada #N`, sem `stop_g`/`stop_addr`/`del_` e sem "Parada Parada".
3. Seccao 6 (Relacao de Trechos Viarios): De/Para devem aparecer como `Parada #N · <endereco>`; Partida 🚗 / Retorno 🏁 intactos.

Pontos de atencao: um candidato ainda nao visitado aparece com a posicao FINAL dele na rota; conferir que distancias/tempos no texto ("90m", "30 s") nao foram corrompidos.

## Desfecho e Validacao Real
Comportamento observado nos testes automatizados (24 casos no arquivo, suite completa verde): a Explicabilidade (Secao 5) numera por posicao no cabecalho, nos candidatos e na rationale, sem id cru e sem duplicar "Parada"; a guarda numerica preserva "90m"; a Relacao de Trechos Viarios (Secao 6) anota `Parada #N · <endereco>`.

Armadilhas/decisoes desta sessao:
- **Tecnica da rationale:** o `pointId ?? id` heterogeneo obrigou a trocar "2 ids dirigidos" por "varredura do mapa com guarda numerica" (ids distintos livres; numericos so apos "Parada "/"Parada #"; chave mais longa primeiro). Registrado como refinamento da abordagem aprovada no Portao 1, sem mudar escopo nem tocar o motor.
- **Lint:** pediu formatacao prettier nos trechos novos; corrigido com `eslint --fix`.

Validacao manual real (dossie do romaneio `06-07-2026.xlsx` no A* por tempo, rodada `run_2026-10-08T07-08-08-191Z`, colado pelo mantenedor):
- Seccao 5 cabecalho: "De `Parada #1` ➔ Para `Parada #2`" (a partida segue como `start-external`, que nao e parada).
- Seccao 5 candidatos: todos por `Parada #N`, rotulados pela posicao final na rota (ranqueados por custo), sem stop_g/stop_addr/del.
- Seccao 5 rationale: "Partindo de Parada #1. Seguiu para Parada #2 (30 s, 90m)." -- sem id cru, sem "Parada Parada", com "90m"/"133m" intactos; o Passo #1 confirma `Parada #stop_addr...` -> `Parada #1`.
- Seccao 6 trechos: "`Parada #8 · Rua Visconde de Piraja, 459` -> `Parada #9 · ...462 B`"; Partida 🚗 intacta; endereco preservado e coerente com a Seccao 4.
Confirma os tres alvos em dados reais.

Gates (worktree, com evidencia em `docs-mentor/.evidencias/logs/`): tipos ✓, lint ✓, testes ✓, build ✓.

```json mentor:memoria
{
  "resultado": "Numeracao unica de parada estendida ao dossie inteiro em core/exportReport.ts: um mapa id->'Parada #N' (posicao na rota) alimenta a Explicabilidade (Secao 5: cabecalho, candidatos e rationale) e a Relacao de Trechos Viarios (Secao 6: 'Parada #N · endereco'), igual a Secao 4 e ao card, sem tocar o motor (core/trace.ts).",
  "aprendizados": [
    "A numeracao unificada pertence a camada do relatorio (generateFullLabReport), unica com o routeSequence final; o motor nao sabe a posicao final dos candidatos durante a busca.",
    "A rationale e cozida com 'pointId ?? id' e varia entre builders; limpar a prosa exige guarda numerica (so trocar chave numerica apos 'Parada '/'Parada #') e processar da chave mais longa para a mais curta, senao corrompe numeros como '90m' e colide stop_g1/stop_g11."
  ],
  "limites_conhecidos": [
    "A Secao 6 anota a posicao mas mantem o nivel de entrega do leg; trechos internos de um mesmo grupo repetem o mesmo 'Parada #N' (por decisao, para nao perder o endereco).",
    "Ids que nao resolvem no mapa (ex.: start-external, return-base, entrega fora de parada) caem no fallback e mantem o texto atual naquele campo."
  ]
}
```
