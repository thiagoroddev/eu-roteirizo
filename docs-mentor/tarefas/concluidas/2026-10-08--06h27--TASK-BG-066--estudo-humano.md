# TASK-BG-066 · Laboratorio: formato de tempo unico (formatador compartilhado e arredondamento correto)

<!-- mentor:plano:inicio sha256="e8480f4667c64bf7f35fb5e97a6628c1b8467df27a096beac02d9aaabc09a13a" -->

## Plano aprovado (Portao 1, 08/10/26)

Fatia A do epico TASK-BG-062 (item 7). Cria o **contrato entre fatias**: um formatador de duracao unico em
`core/`, que a fatia B (card + log) consome. So apresentacao de duracao; sem motor, sem score.

### O problema (os 5 formatadores)
Ha 5 `formatDuration`/`fmtDur` duplicados e divergentes, em dois estilos:
- minuto+segundo ("2min 44s"): `core/exportReport.ts:65` e `browser/components/ComparisonTable.tsx:113`, ambos com o bug `s = Math.round(seconds % 60)` que da 60 (179,6 s -> "2min 60s"), e o mesmo no nivel da hora ("3h 60min").
- so minutos inteiros ("3 min"): `StepNavigator.tsx:79`, `LegInspector.tsx:74`, `labMapPopups.ts:79`. Daqui sai o "Tempo: 3 min" do card contra o "2min 44s" do dossie para o mesmo 164 s.

### A correcao (formato canonico aprovado: "2min 44s")
Um unico `core/formatDuration.ts`, arredondando a partir de segundos inteiros (o segundo nunca vira 60; a hora arredonda para o minuto):
- `< 60 s` -> "45 s"
- `60 s - 59 min` -> "2min 44s" (ou "N min" quando exato)
- `>= 1 h` -> "4h 0min" (segundos caem nessa escala, como ja e hoje)
- vazio/nao-finito -> "—"

Conferido contra os testes atuais: 280 s->"4min 40s", 14370 s->"4h 0min" (nao "3h 60min"), 480 s->"8 min". 179,6 s deixa de ser "2min 60s" e vira "3 min".

### O que muda, arquivo por arquivo
- `core/formatDuration.ts` (novo) - a funcao unica.
- `core/formatDuration.test.ts` (novo) - casos de borda.
- `core/exportReport.ts` - remove `fmtDur` local, importa o unico (dossie perde os sentinelas "N/D"/"Infinito" **de duracao** -> "—"; nenhum teste depende disso).
- `browser/components/ComparisonTable.tsx` - remove `fmtDur` local, importa.
- `StepNavigator.tsx`, `LegInspector.tsx`, `labMapPopups.ts` - removem `formatDuration` local, importam. (`LegInspector.formatEstimatedMinutes` e os `fmtDist` ficam.)
- Testes a ajustar: `LegInspector.test.tsx:249` ("45s"->"45 s"); conferir `labMapPopups.test` e `StepNavigator.test` (este nao afirma duracao). `ComparisonTable.test` passa como esta.

### Reuso / Impacto / Riscos / Proporcionalidade
- **Reuso:** o formato do dossie/ComparisonTable vira o canonico; `core/timeAudit.ts` (parcelas do A*, "25 s") NAO muda -- e a referencia de formato citada no escopo.
- **Impacto:** apresentacao de duracao (dossie + card + views). Sem motor/score. `fmtDist` (distancia, tambem duplicado) fica fora.
- **Riscos:** strings mudam em 3 componentes -> testes ajustados junto; `labMapPopups` exporta `formatDuration` -> conferir importadores e reexportar o unico.
- **Proporcionalidade:** 1 modulo novo + 5 pontos + testes. E o contrato que a fatia B consome.

### Avaliacao
Complexidade **Baixa**, dominante **acoplamento** (5 pontos de uso + ajuste de testes); logica trivial, validacao deterministica. Perfil geral, effort medio. Habilidade: `test-design`.

### Gates
`npm run typecheck`, `npm run lint`, `npm run test`, `npm run build` via `node mentor.mjs task gates TASK-BG-066`.

<!-- mentor:plano:fim -->

## Decisoes tomadas
- Criado `core/formatDuration.ts` como ponto unico. Canonico "2min 44s": `<60s`->"45 s"; `1-59min`->"2min 44s" (ou "N min" exato); `>=1h`->"4h 0min" (segundos caem). Arredonda de segundos inteiros (mata "2min 60s" e "3h 60min"); vazio/nao-finito->"—".
- `core/exportReport.ts` e `ComparisonTable.tsx` mantem o nome `fmtDur` como **alias local** do unico (`const fmtDur = formatDuration`) -- diff minimo, logica unica, pontos de uso intactos.
- `StepNavigator.tsx`, `LegInspector.tsx` e `labMapPopups.ts` passam a importar `formatDuration`; o `labMapPopups` **reexporta** o unico (seus consumidores e o teste continuam importando dali).
- Formato canonico preciso adotado em TODO o laboratorio, inclusive os popups do mapa (antes mostravam "3 min" grosseiro).

## O que nao foi feito, e por que
- `fmtDist` (distancia, tambem duplicado nos mesmos arquivos) ficou fora: o item 7 e so tempo.
- `core/timeAudit.ts` (parcelas do A*, "25 s") nao mudou -- e a referencia de formato citada no escopo.
- `LegInspector.formatEstimatedMinutes` (formato "X.X min") permanece: nao e o formatador de duracao canonico.

## Testes de descoberta
- A unificacao mudou strings em pontos que mostravam so minutos ("3 min") ou "Xs" sem espaco: **8 assercoes** em `labMapPopups.test`, `LegInspector.test` e `LaboratoryMap.test` (tooltips do mapa). Ajustadas ao canonico (ex.: 150 s "3 min"->"2min 30s"; 171 s ->"2min 51s"; 45 s "45s"->"45 s"; 210 s "4 min"->"3min 30s"). So apareceram ao rodar a suite.

## Aprendizados
- Havia 5 formatadores de duracao divergentes. O bug "2min 60s" vinha de arredondar minuto e segundo separadamente (`s = round(seconds % 60)` pode dar 60); decompor a partir de segundos inteiros resolve nos dois niveis (minuto e hora).
- Os popups do mapa usavam o formato grosseiro (so minutos); unificar deixa card, dossie, inspecao de trecho e mapa consistentes.

## Roteiro Sugerido de Validacao Manual (Usuario)
Pronto para testar (orientativo, sem bloqueio; prototipo):
1. Abrir o laboratorio; conferir que o card de explicabilidade, o dossie (Copiar Log), a inspecao de trecho e os popups do mapa mostram a mesma duracao no mesmo formato (ex.: 164 s -> "2min 44s" em todos).
2. Conferir que nada mostra "2min 60s" nem "3h 60min".

## Desfecho e Validacao Real
Comportamento observado nos testes automatizados (suite do lab verde: 686 + o novo `core/formatDuration.test.ts`): existe um formatador unico; 179,6 s -> "3 min" (nao "2min 60s"); 3599,6 s -> "1h 0min"; 14370 s -> "4h 0min" (nao "3h 60min"); o mesmo numero gera a mesma string no card e no dossie.

Armadilhas desta sessao:
- **Ripple de formato:** a troca mudou 8 assercoes em 3 testes (incl. tooltips do mapa, que usavam o formato grosseiro); ajustadas ao canonico. So apareceram ao rodar a suite inteira.
- **Lint:** as remocoes dos formatadores locais deixaram linhas em branco (prettier); corrigido com `eslint --fix`.
- **Processo:** iniciei a BG-062 (epico) cedo demais numa worktree antes de dimensionar; liberei a posse (`posse liberar`), descartei a worktree e fatiei na principal. Esta fatia A nasceu limpa.

Contrato do epico TASK-BG-062 entregue: `core/formatDuration.ts` pronto para a fatia B (card + log) consumir. Validacao manual real pelo operador: pendente (opcional em prototipo).

Gates (worktree, evidencia em `docs-mentor/.evidencias/logs/`): tipos ✓, lint ✓, testes ✓, build ✓.

```json mentor:memoria
{
  "resultado": "Formatador de duracao unico criado em core/formatDuration.ts (canonico '2min 44s', arredondando de segundos inteiros) e adotado nos 5 pontos do laboratorio (exportReport e ComparisonTable via alias fmtDur; StepNavigator, LegInspector e labMapPopups via import; labMapPopups reexporta). Mata o bug '2min 60s'/'3h 60min' e unifica card, dossie, inspecao e popups do mapa. E o contrato entre fatias do epico BG-062 (fatia A).",
  "aprendizados": [
    "O bug '2min 60s' vem de arredondar minuto e segundo em separado; decompor de Math.round(segundos) resolve no minuto e na hora (hora arredonda para o minuto, 14370s->'4h 0min').",
    "Unificar o formatador muda strings nos consumidores que usavam formato grosseiro (popups do mapa, LegInspector): os testes de componente travam o formato antigo e precisam de ajuste junto."
  ],
  "limites_conhecidos": [
    "fmtDist (distancia) continua duplicado nos mesmos arquivos; fora do escopo do item 7.",
    "Abaixo de 1h mostra segundos ('2min 44s'); a partir de 1h os segundos caem ('4h 0min'), mantendo o comportamento de escala que ja existia."
  ]
}
```
