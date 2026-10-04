# TASK-BG-040 · Laboratorio no motor Valhalla: tracado e vias do /route pedestre na caminhada e distancia exibida igual a do tracado, com metricas, score e vencedores recalculados no worker e na CLI

## Problema

Com o motor Valhalla, os circuitos a pe aparecem em linha reta; com A* seguem as ruas (relato do
mantenedor na validacao da TASK-BG-035). Exigencia do mantenedor: o calculo tem de ser funcional, nao so
visual; cada card, o log e o dossie geral mostram a distancia a pe correta.

## Diagnostico

- `providers/valhallaProvider.ts`: `ValhallaWalkingProvider` so baixa a matriz pedestre
  (`sources_to_targets`): distancia e tempo pela rede, mas tracado `[de, para]` e sem nome de via. O
  `pathCache` de caminhada e declarado e lido, nunca escrito. O veiculo ganha tracado depois da rodada
  (`enrichAttemptWithValhallaRoutes`, `/route` com `auto`); a caminhada nunca teve o equivalente.
- Os numeros exibidos (cards da inspecao, tooltips, `ComparisonTable`, dossie) ja vem da matriz pela rede,
  nao da linha reta. Falta: o tracado, as vias e a garantia de que o numero e o do caminho desenhado.
- Os logs/dossie nao mostram a caminhada por parada: o relatorio da sequencia soma veiculo + caminhada do
  trecho, e na modalidade agrupada a caminhada fica por parada (`stopMetrics`), nao no trecho.

## Lugar no epico

Fatia 3 de 4 do epico TASK-BG-036 (limites do card: TASK-BG-038; logs e dossie por parada: TASK-BG-039; acesso a pe desenhado pela rede: TASK-BG-041, que depende desta).

## Plano tecnico desta tarefa (revisado em 04/10/26, depois da TASK-BG-043)

O plano anterior enriquecia a caminhada depois da rodada e recalculava metricas, score e vencedores num
modulo novo. Desde a TASK-BG-043 a caminhada da parada e rede ate o ponto em frente a cada endereco +
trecho final em linha reta, e a individual nao tem rede (o carro para em frente ao endereco). Revisao:
buscar o tracado antes da avaliacao, para a propria avaliacao usar a distancia do tracado.

### `__utilidades-back-office__/routing-lab/providers/localWalkingProvider.ts`

- `WalkingRoutingProvider.prepararCircuitos?(circuitos, signal)`: gancho opcional, assincrono. Cada
  circuito e `{ ancora, pontos }` (pontos em frente aos enderecos, na ordem da parada). O A* nao implementa.

### `__utilidades-back-office__/routing-lab/providers/valhallaProvider.ts`

- `ValhallaWalkingProvider.prepararCircuitos`: um `multiRoute([ancora, ...pontos, ancora], "pedestrian")`
  por circuito com pernas nao nulas, com as mesmas opcoes de custo da matriz. Cada perna grava distancia,
  tempo, tracado e vias no cache por par; `findWalkingSegment` passa a devolver vias e motivo
  `valhalla-route`. Circuito repetido nao chama de novo.
- Falha do `/route`: o circuito fica com a matriz e o tracado reto; conta no resultado.
- Divergencia: pares com diferenca matriz x tracado acima de max(10 m, 10%) entram no resultado, com a maior.

### `__utilidades-back-office__/routing-lab/core/runner.ts`

- Depois do agrupamento e antes da avaliacao: `await walkingProvider.prepararCircuitos?.(...)` com as
  paradas agrupadas; idem para as paradas da referencia humana avaliada na rodada. O resultado vira linha
  de diagnostico das tentativas agrupadas ("caminhada pelo tracado do Valhalla: N paradas, F com matriz,
  maior divergencia X m").
- Nada mais muda: `evaluateGroupedSolution` ja le os segmentos do provedor, entao caminhada, walkLegs,
  tempo, score, limites e vencedores saem do tracado. CLI e worker ficam iguais porque os dois usam o runner.

### `__utilidades-back-office__/routing-lab/browser/lab.worker.ts`

- `EVALUATE_REFERENCE` (avaliacao avulsa da referencia): prepara os circuitos de
  `resolveReferenceStops(...)` antes de `evaluateReferenceRun`.

### Fora desta fatia

- Individual e parada de um endereco: sem rede a tracar; trecho final segue linha reta (TASK-BG-043).
- Calcada no Valhalla e acesso desenhado: TASK-BG-041 (escopo a reavaliar: o trecho final em linha reta foi
  validado). Logs e dossie por endereco: TASK-BG-039.

### Testes (TDD)

- `providers/valhallaProvider.test.ts`: circuito com fetch simulado recebe tracado, vias e distancia por
  perna; falha preserva a matriz e avisa.
- `core/runner.test.ts`: provedor com `prepararCircuitos` muda a caminhada avaliada, walkLegs, tempo e
  score da tentativa agrupada para a distancia do tracado.
- `node/run.test.ts` e `browser/lab.worker.test.ts`: CLI e referencia avulsa com Valhalla simulado usam o
  tracado.

## Riscos

- Score e vencedor podem mudar depois do enriquecimento (o algoritmo decidiu com a matriz). Medir a
  divergencia matriz x rota com o Valhalla no ar e registrar.
- Uma chamada `/route` por parada alonga a rodada em romaneio grande.
- Rodadas salvas antes desta tarefa ficam com a distancia da matriz.

## Roteiro Sugerido de Validacao Manual (Usuario)

1. Subir o Valhalla local (`node __utilidades-back-office__/valhalla/servir.mjs`) e `npm run dev:lab`.
2. `romaneio-teste-9-paradas.xlsx` e `06-07-2026.xlsx`, motor Valhalla: expandir paradas agrupadas; os
   tracejados laranja viram as esquinas pelas ruas (nao cortam o quarteirao) e o card mostra "Vias a pe".
3. Conferir que a distancia de cada endereco no card de inspecao, o total da parada e o total da tentativa
   na tabela de comparacao batem entre si e com o dossie exportado.
4. Repetir no A*: nada muda.

## Decisoes do Portao 1 (04/10/26)

- Mantenedor aprovou o plano revisado ("autorizado"): tracado antes da avaliacao (alternativa B), sem
  modulo de recalculo; individual e parada de um endereco fora (trecho final em linha reta).

## Decisoes tomadas

- O gancho `prepararCircuitos` e opcional na interface: o A* nao implementa e nada muda nele.
- O tracado de cada perna grava no mesmo cache por par que a matriz usa, sobrescrevendo a distancia; a
  ordem dos membros da parada e a do agrupamento, igual em todas as receitas, entao um circuito e tracado
  uma vez e serve a todas.
- Pontos consecutivos iguais (ancora = ponto em frente do primeiro endereco) saem da chamada ao /route.
- Fixture `providers/__fixtures__/fakeValhalla.ts`: Valhalla simulado pela geometria para CLI e worker.

## O que nao foi feito, e por que

- Individual e parada de um endereco: sem rede a tracar (TASK-BG-043).
- Calcada no Valhalla e acesso desenhado: TASK-BG-041. Logs e dossie por endereco: TASK-BG-039.

## Testes de descoberta

- Nenhum teste existente mudou: a avaliacao ja lia os segmentos do provedor.

## Aprendizados

- Matriz e /route pedestre do mesmo Valhalla divergem no maximo 1 m por perna nos romaneios medidos:
  o risco de o limite conferido com a matriz no agrupamento estourar depois do tracado e desprezivel.

## Desfecho e Validacao Real

- Vermelho registrado com os cinco testes de criterio antes da implementacao (tracado com 2 pontos,
  runner sem chamar o motor, metodo inexistente).
- Contra o Valhalla local (script com a malha OSM e o importador do laboratorio, limites 200/400 m):
  romaneio de teste, 3 de 3 paradas tracadas, 0 falhas, divergencia maxima 1 m por perna, 23 ms;
  06-07-2026.xlsx, 15 de 15 paradas tracadas, 0 falhas, 24 de 44 trechos virando esquina (mais de 2
  pontos), todos com vias, divergencia maxima 1 m, 45 ms; walkLegs continuam somando a parada.
- Gates pelo `task gates`: tipos, lint, testes e build.

