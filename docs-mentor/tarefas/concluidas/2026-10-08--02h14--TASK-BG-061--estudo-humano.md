# TASK-BG-061 · Laboratorio: dossie com distancia total de veiculo + caminhada correta, trechos identificados pela parada e limite violado por receita

<!-- mentor:plano:inicio sha256="351031f72b88c1deab989f40fbcef676628edae76d2fa8404bf167e6385e10dd" -->

## Plano aprovado (Portao 1, 08/10/26)

### Problema (item 4 da TASK-BG-039)
No dossie do romaneio `06-07-2026.xlsx` no A* (validacao da TASK-BG-042, 04/10/26):

1. **Soma da distancia total errada.** `core/exportReport.ts:307` monta `legDist = vehicleDistanceMeters + leg.walkDistanceMeters`, mas `RouteLeg` (`core/types.ts:125-127`) deixa o trecho final de acesso (`accessWalkMeters`) fora de `walkDistanceMeters`, e a caminhada interna das paradas agrupadas (circuito a pe) nem e um "trecho" dessa tabela de veiculo. Por isso o acumulado fica ~ so veiculo (7,86 km). A caminhada real total ja existe canonica em `metrics.walkStreetMeters + estimatedAccessMeters`, entregue pelo helper `routeWalkMeters(metrics)` (ja usado no resto do dossie, `core/exportReport.ts:226`). 3,46 km = 11,32 - 7,86.
2. **Trechos identificados por `del_pt_...`.** `core/exportReport.ts:313/333`: o `label` cai no id cru quando nao ha grupo. O card "Sequencia Completa de Paradas" numera pela posicao na rota (`idx + 1`, `browser/components/RouteDetailsList.tsx:134`). O dossie deve usar a mesma numeracao de posicao.
3. **Limite violado por receita ausente.** `AttemptEligibility.reasons` (`core/types.ts:339`) ja traz o texto da violacao (ex.: "Limite de caminhada individual violado", `core/eligibility.ts:138`), mas em nivel de rota, sem nomear a parada. A checagem itera `stopMetrics` contra `limits` (`core/eligibility.ts:145-147`) sem registrar qual parada estourou.

### O que muda, arquivo por arquivo
- `core/exportReport.ts`
  - `generateSequenceReport` recebe param opcional `metrics?: CanonicalRouteMetrics`. A linha "Distancia Total Percorrida (veiculo + caminhada)" (`:363`) passa a somar `metrics.vehicleDistanceMeters + routeWalkMeters(metrics)`. As colunas por-trecho/acumulado seguem representando o caminho do veiculo (deixado explicito no cabecalho). **(item 1)**
  - O `label` de cada linha passa a `Parada #<posicao na rota>` (o `stepNumber`/`idx+1` do card); id/pointId e endereco continuam na coluna de endereco. **(item 2)**
  - Em `generateComparisonReport` / secao por-receita (`:221-229`): quando `att.eligibility?.isEligible === false`, imprimir as `reasons`; e, derivando de `att.stopMetrics` vs `limits`, listar as paradas (por posicao) que estouraram cada limite. **(item 3)**
  - `generateFullLabReport` (`:449`) passa `att.metrics` ao `generateSequenceReport`.
- `core/exportReport.test.ts` - caracterizacao previa + casos novos dos 3 criterios de aceite.

### Decisao do item 3 (aprovada: "rederivar ok")
Nao mexer em `core/eligibility.ts`: ele continua produzindo o veredito/`reasons` de rota, e o dossie **re-deriva** a atribuicao por parada a partir de `stopMetrics` + `limits` que ja tem em maos. Mantem o escopo no relatorio e nao arrisca o calculo de ranking. A alternativa (enriquecer as `reasons` dentro de `eligibility.ts`) tocaria o motor de elegibilidade e seus testes - maior raio de impacto para ganho so de apresentacao.

### Reuso
Existentes: `routeWalkMeters`, `fmtDist`/`fmtDur`, `CanonicalRouteMetrics`/`StopMetrics`, `AttemptEligibility.reasons`, numeracao `idx+1` do card. Nenhum artefato novo.

### Impacto / Riscos / Proporcionalidade
- **Impacto:** so o texto do relatorio/dossie Markdown. Nao toca motor de rota, score nem elegibilidade. Sem dependencias novas, sem ADR (nao ha ADR de relatorio; segue convencoes do arquivo).
- **Riscos:** (a) confirmar que `routeWalkMeters(metrics)` reconcilia com a soma das paradas no cenario agrupado (coberto por teste); (b) a re-derivacao do item 3 depende de `limits` estar acessivel no ponto do relatorio - se nao, threado junto com as metricas (dentro do escopo).
- **Proporcionalidade:** pediram o conserto de 3 defeitos de um dossie; proponho editar funcoes de relatorio existentes + testes, sem artefato novo. Y e do tamanho de X.

### Avaliacao
Complexidade **Moderada**, dominante **profundidade de raciocinio** (reconciliar a conta de caminhada e atribuir violacao por parada); acoplamento baixo, incerteza baixa, validacao tratavel por teste deterministico. Perfil geral, effort medio. Habilidade de execucao: `test-design`.

### Gates
`npm run typecheck`, `npm run lint`, `npm run test`, `npm run build` (comandos do `contexto.json`), via `node mentor.mjs task gates TASK-BG-061`.

<!-- mentor:plano:fim -->

## Decisoes tomadas
- **Item 1:** a linha "Distancia Total Percorrida (veiculo + caminhada)" passou a somar `metrics.vehicleDistanceMeters + routeWalkMeters(metrics)` (caminhada canonica = rede + trecho final), com decomposicao explicita "(veiculo X + caminhada Y)". As colunas por-trecho/acumulado seguem sendo o caminho do veiculo; a caminhada acontece dentro das paradas (circuito a pe + trecho final), nao nos trechos do veiculo. `generateSequenceReport` ganhou o param opcional `metrics`, passado por `generateFullLabReport`.
- **Item 2:** a identidade de cada trecho virou `Parada #<posicao na rota>` (`idx + 1`), igual ao badge do card `RouteDetailsList`. O `pointId` do endereco foi preservado na coluna de endereco (`Ponto <id>`) quando nao ha notas.
- **Item 3:** re-derivacao no relatorio (decisao "rederivar ok"). `att.eligibility.reasons` imprime o motivo da inelegibilidade; `att.stopMetrics` vs `att.comparisonContext.limits` atribui a parada (por posicao) que estourou caminhada total / circuito a pe / pacotes. Bloco restrito a `comparisonRole !== "reference"`.

## O que nao foi feito, e por que
- Nao toquei `core/eligibility.ts` (decisao do mantenedor): o motor segue produzindo veredito e `reasons` de rota; a atribuicao por parada e re-derivada no relatorio.
- Nao mexi nas colunas por-trecho/acumulado da tabela (seguem o caminho do veiculo); so a linha de total agrega a caminhada.
- Itens 5/6/8/12 e os popups do item 1 foram descartados no split da TASK-BG-039; o item 7 foi para a TASK-BG-062. Nada disso entra aqui.

## Testes de descoberta
- A tentativa de referencia ("Referencia humana apenas visual; nao disputa ranking") e inelegivel por design. Sem o guard `comparisonRole !== "reference"`, o bloco do item 3 vazava esse motivo e quebrava o teste existente "secao de referencia avaliada". Virou o guard; coberto pela suite.

## Aprendizados
- A caminhada total nao esta nos `legs`: `leg.walkDistanceMeters` exclui o trecho final de acesso (`accessWalkMeters`) e o circuito interno das paradas agrupadas. A fonte canonica e `routeWalkMeters(metrics)` = `walkStreetMeters + estimatedAccessMeters`. Por isso o total somava so o veiculo.
- `AttemptEligibility.reasons` e de nivel de rota; a atribuicao por parada precisa ser re-derivada de `stopMetrics` vs `limits` (nao existe no veredito).

## Roteiro Sugerido de Validacao Manual (Usuario)
Pronto para testar (orientativo, sem bloqueio; prototipo, `validacao: nao_requer`):
1. Gerar o dossie de um romaneio no motor A*/Valhalla.
2. Conferir a linha "Distancia Total Percorrida (veiculo + caminhada)": deve mostrar o total com a decomposicao "(veiculo X + caminhada Y)", nao so o veiculo.
3. Na "Sequencia Completa de Paradas", os trechos devem aparecer como "Parada #N", batendo com a numeracao do card.
4. Numa receita que estoure o limite de caminhada, a secao da receita deve mostrar "Elegibilidade: nao disputa o ranking" com o motivo e "Parada #N: caminhada total ... > limite ...".

Pontos de atencao: cenario agrupado (circuito a pe) vs individual; receita elegivel nao deve exibir o bloco de elegibilidade; a referencia humana nunca aparece como violacao de limite.

## Desfecho e Validacao Real
Comportamento observado nos testes automatizados (21 casos no arquivo, suite completa verde): a linha de distancia total passou a somar veiculo + caminhada com decomposicao; os trechos sao numerados por posicao (`Parada #N`); receitas candidatas inelegiveis mostram o motivo e a parada que estourou cada limite.

Armadilhas desta sessao:
- **Isolamento de worktree:** os primeiros edits de producao foram para a pasta principal (o cwd do shell resetava para la e usei caminhos absolutos dela). Detectado pelo git status, o arquivo foi copiado para a worktree e a pasta principal restaurada (`git restore`). Os gates que eu havia rodado antes da correcao refletiam o arquivo original, nao as mudancas.
- **Vazamento da referencia:** o bloco do item 3 imprimia o motivo "apenas visual" da tentativa de referencia; resolvido com o guard `comparisonRole !== "reference"`.

Gates (worktree, com evidencia em `docs-mentor/.evidencias/logs/`): tipos ✓, lint ✓, testes ✓, build ✓.

Validacao manual real (dossie do romaneio `06-07-2026.xlsx` no A* por tempo, rodada `run_2026-10-08T04-56-30-504Z`, colada pelo mantenedor):
- Item 1 confirmado: a linha mostrou "10.82 km (veiculo 9.38 km + caminhada 1.44 km)", batendo com a decomposicao por-receita (269 m rede + 1.17 km trecho final = 1439 m). A coluna Distancia Acumulada seguiu sendo o caminho do veiculo (9.38 km); o total soma a caminhada das paradas, com a decomposicao explicita.
- Item 2 confirmado: a "Sequencia Completa de Paradas" numerou `Parada #1`..`Parada #36`, igual ao card, sem `del_pt_`/`stop_` no Identificador; endereco real preservado.
- Item 3 nao exercido nessa rodada: as 5 receitas candidatas ficaram elegiveis (nenhum limite estourado), entao o bloco "Elegibilidade ❌ + Parada #N" corretamente nao apareceu. Coberto pelo teste automatizado; sem violacao real a reportar nessa rodada.
- Fora de escopo observado: Secoes 5 (Explicabilidade) e 6 (Trechos Viarios) ainda usam ids crus (`stop_g9`, `del_addr:...`). Nao faz parte do item 2 (paridade era so com o card "Sequencia Completa de Paradas"; numeracao unica na explicabilidade era o item 5 da BG-039, descartado). Candidato a tarefa futura.

```json mentor:memoria
{
  "resultado": "Dossie do laboratorio corrigido em core/exportReport.ts: a Distancia Total soma veiculo + caminhada (routeWalkMeters) com decomposicao; os trechos da sequencia sao numerados por posicao (Parada #N, igual ao card); e cada receita candidata inelegivel mostra o motivo e a parada que estourou cada limite, re-derivado de stopMetrics vs limits sem tocar o motor de elegibilidade.",
  "aprendizados": [
    "A caminhada total nao esta nos legs (walkDistanceMeters exclui acesso final e circuito interno); a fonte canonica e routeWalkMeters(metrics) = walkStreetMeters + estimatedAccessMeters.",
    "AttemptEligibility.reasons e de nivel de rota; a atribuicao por parada precisa ser re-derivada de stopMetrics vs comparisonContext.limits.",
    "A tentativa de referencia e inelegivel por design (apenas visual); relatorios que listam motivos de inelegibilidade devem excluir comparisonRole === 'reference'."
  ],
  "limites_conhecidos": [
    "O bloco de elegibilidade por parada so aparece para tentativas 'completed' com scoreBreakdown na secao de decomposicao por receita; receitas que falham antes de pontuar nao entram nessa secao.",
    "A atribuicao de parada cobre os limites maxTotalWalkMeters, maxLoopStreetMeters e maxPackagesPerStop; maxWalkFromStopMeters nao foi atribuido por parada nesta tarefa."
  ]
}
```
